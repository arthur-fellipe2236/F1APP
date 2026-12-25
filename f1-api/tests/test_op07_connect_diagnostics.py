import errno
import hashlib
import re
import socket
import ssl
import struct
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch


WORKFLOW_PATH = Path(__file__).resolve().parents[2] / ".github" / "workflows" / "db-upgrade.yml"


def _extract_guard_source() -> tuple[str, str]:
    raw = WORKFLOW_PATH.read_text(encoding="utf-8").replace("\r\n", "\n")
    sha_match = re.search(r'EXPECTED_GUARD_SHA:\s*"([0-9a-f]{64})"', raw)
    assert sha_match is not None, "EXPECTED_GUARD_SHA não encontrado no workflow."
    expected_sha = sha_match.group(1)

    start_marker = 'cat << \'EOF\' > "$TARGET_DIR/db_migration_guard.py"\n'
    idx_start = raw.index(start_marker) + len(start_marker)
    idx_end = raw.index("\n          EOF\n", idx_start)
    body = raw[idx_start:idx_end]
    dedented = "\n".join(
        line[10:] if line.startswith("          ") else line
        for line in body.split("\n")
    ) + "\n"
    return expected_sha, dedented


def _load_guard_module():
    if "sqlalchemy" not in sys.modules:
        sa_mod = types.ModuleType("sqlalchemy")
        sa_mod.create_engine = MagicMock()
        sa_mod.text = lambda s: s
        sa_engine_mod = types.ModuleType("sqlalchemy.engine")
        sa_engine_mod.URL = types.SimpleNamespace(create=MagicMock())
        sa_engine_mod.Engine = object
        sys.modules["sqlalchemy"] = sa_mod
        sys.modules["sqlalchemy.engine"] = sa_engine_mod

    _, source = _extract_guard_source()
    mod = types.ModuleType("db_migration_guard_under_test")
    exec(compile(source, "db_migration_guard.py", "exec"), mod.__dict__)
    return mod


class TestOp07ConnectDiagnostics(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.guard = _load_guard_module()

    def test_workflow_guard_sha_and_safety_gates(self):
        expected_sha, source = _extract_guard_source()
        actual_sha = hashlib.sha256(source.encode("utf-8")).hexdigest()
        self.assertEqual(actual_sha, expected_sha)

        raw = WORKFLOW_PATH.read_text(encoding="utf-8").replace("\r\n", "\n")
        for step_name in (
            "Pre-Upgrade Remote Drift Check",
            "Execute Alembic Migration (flask db upgrade e4f9b2c8a170)",
            "Post-validation — Migration Integrity Check",
        ):
            self.assertIn(f"- name: {step_name}", raw)
            blocked_pattern = rf"- name:\s*{re.escape(step_name)}\n\s*if:\s*\$\{{\{{\s*false\s*\}}\}}"
            self.assertNotRegex(raw, blocked_pattern)

    def test_classifier_allowlist_and_sanitization(self):
        cases = [
            ("FATAL: Tenant or user not found for secret_host.pooler.supabase.com", "SUPAVISOR_TENANT_OR_USER_NOT_FOUND"),
            ("FATAL: Circuit breaker open: Unable to establish connection to upstream database", "SUPAVISOR_CIRCUIT_BREAKER"),
            ("FATAL: Too many authentication errors", "SUPAVISOR_CIRCUIT_BREAKER"),
            ("Unable to establish connection to upstream database", "SUPAVISOR_UPSTREAM_CONNECT_ERROR"),
            ("FATAL: Address not in tenant allow_list: 198.51.100.10", "SUPAVISOR_ADDRESS_BLOCKED"),
            ("FATAL: password authentication failed for user postgres.ropnzcaeyveakxlvnimo", "AUTH_FAILED"),
            ("FATAL: role postgres.ropnzcaeyveakxlvnimo is not permitted to log in", "AUTH_ROLE_OR_SCRAM_ERROR"),
            ("FATAL: unsupported startup parameter: lock_timeout", "UNSUPPORTED_STARTUP_OPTION"),
            ("FATAL: Max client connections reached", "POOL_CAPACITY_EXCEEDED"),
            ("could not translate host name 'aws-0-sa-east-1.pooler.supabase.com' to address", "DNS_RESOLUTION_ERROR"),
            ("connection to server at 198.51.100.10, port 5432 failed: timeout expired", "TCP_TIMEOUT"),
            ("connection to server at 198.51.100.10, port 5432 failed: Connection refused", "TCP_CONNECTION_REFUSED"),
            ("Network is unreachable", "NETWORK_UNREACHABLE"),
            ("SSL connection has been closed unexpectedly; certificate verify failed", "TLS_CERT_VERIFY_ERROR"),
            ("SSL SYSCALL error: EOF detected", "TLS_HANDSHAKE_ERROR"),
            ("server closed the connection unexpectedly", "SERVER_CLOSED_CONNECTION"),
            ("something completely unexpected with postgresql://postgres:supersecret@db.host:5432/postgres", "UNKNOWN_LIBPQ_OPERATIONAL_ERROR"),
        ]

        for raw_msg, expected_reason in cases:
            orig = Exception(raw_msg)
            wrapper = RuntimeError("wrapper")
            wrapper.orig = orig
            reason = self.guard.classify_libpq_operational_error(wrapper)
            self.assertEqual(reason, expected_reason)
            self.assertNotIn("supersecret", reason)
            self.assertNotIn("198.51.100.10", reason)
            self.assertNotIn("supabase", reason)

    def test_sqlstate_orig_class_and_secret_redaction(self):
        class FakePsycopg2Error(Exception):
            def __init__(self, msg, pgcode=None):
                super().__init__(msg)
                self.pgcode = pgcode

        class FakePsycopg3Error(Exception):
            def __init__(self, msg, sqlstate=None):
                super().__init__(msg)
                self.sqlstate = sqlstate

        err_pg2 = FakePsycopg2Error("Circuit breaker open", pgcode="XX000")
        wrap_pg2 = RuntimeError("outer")
        wrap_pg2.orig = err_pg2
        self.assertEqual(self.guard.extract_safe_sqlstate(wrap_pg2), "XX000")
        self.assertEqual(self.guard.extract_safe_orig_class(wrap_pg2), "FakePsycopg2Error")

        err_pg3 = FakePsycopg3Error("auth failed", sqlstate="28P01")
        wrap_pg3 = RuntimeError("outer")
        wrap_pg3.__cause__ = err_pg3
        self.assertEqual(self.guard.extract_safe_sqlstate(wrap_pg3), "28P01")
        self.assertEqual(self.guard.extract_safe_orig_class(wrap_pg3), "FakePsycopg3Error")

        ctx_err = RuntimeError("SQLSTATE[08006] failure")
        wrap_ctx = RuntimeError("outer")
        wrap_ctx.__context__ = ctx_err
        self.assertEqual(self.guard.extract_safe_sqlstate(wrap_ctx), "08006")

        no_sqlstate = RuntimeError("plain failure without code")
        self.assertIsNone(self.guard.extract_safe_sqlstate(no_sqlstate))

        leaky_msg = (
            "Circuit breaker open on postgresql+psycopg2://postgres.ropnzcaeyveakxlvnimo:"
            "MinhaSenhaSecreta@aws-0-us-east-1.pooler.supabase.com:5432/postgres?sslmode=require "
            "password=OutraSenha 198.51.100.10"
        )
        redacted = self.guard.redact_sensitive_text(leaky_msg)
        for secret_frag in ("MinhaSenhaSecreta", "OutraSenha", "ropnzcaeyveakxlvnimo", "198.51.100.10"):
            self.assertNotIn(secret_frag, redacted)

        leaky_orig = FakePsycopg2Error(leaky_msg, pgcode="XX000")
        leaky_wrap = RuntimeError(leaky_msg)
        leaky_wrap.orig = leaky_orig
        meta = {"hostname": "aws-0-us-east-1.pooler.supabase.com", "port": 5432, "sslmode": "require"}
        with patch.object(
            self.guard,
            "probe_postgres_connectivity",
            return_value={"dns": "OK", "tcp": "OK", "tls": "OK", "errno": None},
        ):
            diag = self.guard.format_preflight_diagnostic(leaky_wrap, phase="CATALOG_CONNECT", meta=meta)

        self.assertIn("phase=CATALOG_CONNECT", diag)
        self.assertIn("orig_class=FakePsycopg2Error", diag)
        self.assertIn("sqlstate=XX000", diag)
        self.assertIn("reason=SUPAVISOR_CIRCUIT_BREAKER", diag)
        for secret_frag in ("MinhaSenhaSecreta", "OutraSenha", "ropnzcaeyveakxlvnimo", "198.51.100.10", "supabase"):
            self.assertNotIn(secret_frag, diag)

    def test_probe_dns_failure(self):
        with patch.object(self.guard.socket, "getaddrinfo", side_effect=socket.gaierror(socket.EAI_NONAME, "bad host")):
            res = self.guard.probe_postgres_connectivity("example.invalid", 5432, timeout=10.0)
        self.assertEqual(res["dns"], "ERR_DNS")
        self.assertEqual(res["tcp"], "SKIPPED")
        self.assertEqual(res["tls"], "SKIPPED")
        self.assertEqual(res["errno"], socket.EAI_NONAME)

    def test_probe_tcp_timeout_and_refused(self):
        with patch.object(self.guard.socket, "getaddrinfo", return_value=[(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", 5432))]):
            with patch.object(self.guard.socket, "create_connection", side_effect=TimeoutError("timed out")):
                res_to = self.guard.probe_postgres_connectivity("db.example.com", 5432, timeout=10.0)
            self.assertEqual(res_to["dns"], "OK")
            self.assertEqual(res_to["tcp"], "ERR_TCP_TIMEOUT")
            self.assertEqual(res_to["tls"], "SKIPPED")

            with patch.object(self.guard.socket, "create_connection", side_effect=OSError(errno.ECONNREFUSED, "refused")):
                res_ref = self.guard.probe_postgres_connectivity("db.example.com", 5432, timeout=10.0)
            self.assertEqual(res_ref["dns"], "OK")
            self.assertEqual(res_ref["tcp"], "ERR_TCP_CONNECT")
            self.assertEqual(res_ref["errno"], errno.ECONNREFUSED)
            self.assertEqual(res_ref["tls"], "SKIPPED")

    def test_probe_tls_sslrequest_accept_and_handshake(self):
        mock_sock = MagicMock()
        mock_sock.recv.return_value = b"S"
        mock_tls_sock = MagicMock()
        mock_ctx = MagicMock()
        mock_ctx.wrap_socket.return_value = mock_tls_sock

        with patch.object(self.guard.socket, "getaddrinfo", return_value=[object()]):
            with patch.object(self.guard.socket, "create_connection", return_value=mock_sock) as conn_mock:
                with patch.object(self.guard.ssl, "create_default_context", return_value=mock_ctx):
                    res = self.guard.probe_postgres_connectivity("pooler.example.com", 5432, timeout=10.0)

        conn_mock.assert_called_once_with(("pooler.example.com", 5432), timeout=10.0)
        mock_sock.sendall.assert_called_once_with(struct.pack("!II", 8, 80877103))
        mock_sock.recv.assert_called_once_with(1)
        mock_ctx.wrap_socket.assert_called_once_with(mock_sock, server_hostname="pooler.example.com")
        mock_tls_sock.close.assert_called_once()
        mock_sock.close.assert_called_once()
        self.assertEqual(res, {"dns": "OK", "tcp": "OK", "tls": "OK", "errno": None})

    def test_probe_tls_rejected_without_wrap_socket(self):
        mock_sock = MagicMock()
        mock_sock.recv.return_value = b"N"
        mock_ctx = MagicMock()

        with patch.object(self.guard.socket, "getaddrinfo", return_value=[object()]):
            with patch.object(self.guard.socket, "create_connection", return_value=mock_sock):
                with patch.object(self.guard.ssl, "create_default_context", return_value=mock_ctx):
                    res = self.guard.probe_postgres_connectivity("pooler.example.com", 5432, timeout=10.0)

        mock_ctx.wrap_socket.assert_not_called()
        mock_sock.close.assert_called_once()
        self.assertEqual(res["tls"], "ERR_TLS_REJECTED_BY_SERVER")

    def test_probe_tls_cert_and_handshake_errors(self):
        for err_obj, expected_tls in (
            (ssl.SSLCertVerificationError(1, "verify failed"), "ERR_TLS_CERT_VERIFY"),
            (ssl.SSLError("handshake failed"), "ERR_TLS_HANDSHAKE"),
        ):
            mock_sock = MagicMock()
            mock_sock.recv.return_value = b"S"
            mock_ctx = MagicMock()
            mock_ctx.wrap_socket.side_effect = err_obj

            with patch.object(self.guard.socket, "getaddrinfo", return_value=[object()]):
                with patch.object(self.guard.socket, "create_connection", return_value=mock_sock):
                    with patch.object(self.guard.ssl, "create_default_context", return_value=mock_ctx):
                        res = self.guard.probe_postgres_connectivity("pooler.example.com", 5432, timeout=10.0)

            self.assertEqual(res["tls"], expected_tls)
            mock_sock.close.assert_called_once()

    def test_probe_tls_sslmode_modes(self):
        mode_expectations = (
            ("require", False, ssl.CERT_NONE),
            ("verify-ca", False, ssl.CERT_REQUIRED),
            ("verify-full", True, ssl.CERT_REQUIRED),
        )
        for mode, expected_check_hostname, expected_verify_mode in mode_expectations:
            mock_sock = MagicMock()
            mock_sock.recv.return_value = b"S"
            mock_tls_sock = MagicMock()
            mock_ctx = MagicMock()
            mock_ctx.wrap_socket.return_value = mock_tls_sock

            with patch.object(self.guard.socket, "getaddrinfo", return_value=[object()]):
                with patch.object(self.guard.socket, "create_connection", return_value=mock_sock):
                    with patch.object(self.guard.ssl, "create_default_context", return_value=mock_ctx):
                        res = self.guard.probe_postgres_connectivity(
                            "pooler.example.com", 5432, timeout=10.0, sslmode=mode
                        )

            self.assertEqual(res, {"dns": "OK", "tcp": "OK", "tls": "OK", "errno": None})
            self.assertIs(mock_ctx.check_hostname, expected_check_hostname)
            self.assertEqual(mock_ctx.verify_mode, expected_verify_mode)
            mock_ctx.wrap_socket.assert_called_once_with(mock_sock, server_hostname="pooler.example.com")
            mock_tls_sock.close.assert_called_once()
            mock_sock.close.assert_called_once()

    def test_preflight_only_input_and_step_conditions(self):
        raw = WORKFLOW_PATH.read_text(encoding="utf-8").replace("\r\n", "\n")

        self.assertRegex(
            raw,
            r"workflow_dispatch:\n\s+inputs:\n\s+preflight_only:\n(?:[^\n]*\n)*?\s+required:\s*false\n\s+default:\s*false\n\s+type:\s*boolean",
        )

        gated_steps = (
            "Pre-Upgrade Remote Drift Check",
            "Execute Alembic Migration (flask db upgrade e4f9b2c8a170)",
            "Post-validation — Migration Integrity Check",
        )
        for step_name in gated_steps:
            pattern = (
                rf"- name:\s*{re.escape(step_name)}\n"
                r"\s+if:\s*\$\{\{\s*inputs\.preflight_only\s*!=\s*true\s*\}\}"
            )
            self.assertRegex(raw, pattern)

        # Ensure no step runs after Post-validation so preflight_only=true terminates after Preflight
        after_post_val = raw.split("- name: Post-validation — Migration Integrity Check", 1)[1]
        self.assertNotIn("\n      - name:", after_post_val)


if __name__ == "__main__":
    unittest.main(verbosity=2)
