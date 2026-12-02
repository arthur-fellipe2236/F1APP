"""OP-DROPBOX-14 — Testes unitários isolados dedicados ao SEC40-G02.

Valida diretamente a implementação real de `run_catalog_audit` extraída em
memória do heredoc `db_migration_guard.py` em `.github/workflows/db-upgrade.yml`,
cobrindo preservação da exceção primária, propagação de falhas de limpeza,
precedência entre `conn.close()` e `engine.dispose()`, e notas sanitizadas sem
exposição de mensagens sensíveis.
"""

from __future__ import annotations

import hashlib
import sys
import types
import unittest
from pathlib import Path


WORKFLOW_PATH = Path(__file__).resolve().parents[2] / ".github" / "workflows" / "db-upgrade.yml"
EXPECTED_GUARD_SHA = "a37d61136c6781afc4e374782ee576fd1cc979425b95513d4981e9136028e351"


class _AuditFailureError(RuntimeError):
    pass


class _ConnectFailureError(RuntimeError):
    pass


class _CloseFailureError(OSError):
    pass


class _DisposeFailureError(RuntimeError):
    pass


def _extract_real_guard_source(workflow_path: Path) -> str:
    raw = workflow_path.read_text(encoding="utf-8")
    lines = raw.splitlines()
    start_idx = None
    end_idx = None
    for idx, line in enumerate(lines):
        if "cat << 'EOF' > \"$TARGET_DIR/db_migration_guard.py\"" in line:
            start_idx = idx + 1
        elif start_idx is not None and line.strip() == "EOF":
            end_idx = idx
            break
    if start_idx is None or end_idx is None:
        raise AssertionError("Bloco heredoc db_migration_guard.py não encontrado em db-upgrade.yml.")

    dedented = [
        ln[10:] if ln.startswith("          ") else ln
        for ln in lines[start_idx:end_idx]
    ]
    return "\n".join(dedented) + "\n"


def _load_real_guard_module() -> types.ModuleType:
    source = _extract_real_guard_source(WORKFLOW_PATH)
    actual_sha = hashlib.sha256(source.encode("utf-8")).hexdigest()
    if actual_sha != EXPECTED_GUARD_SHA:
        raise AssertionError(
            f"SHA-256 do Guard extraído ({actual_sha}) diverge do esperado ({EXPECTED_GUARD_SHA})."
        )

    module = types.ModuleType("db_migration_guard_real_g02")
    injected_stubs: list[str] = []
    try:
        try:
            import sqlalchemy  # noqa: F401
        except ModuleNotFoundError:
            sa_mod = types.ModuleType("sqlalchemy")
            sa_engine_mod = types.ModuleType("sqlalchemy.engine")
            sa_engine_mod.URL = object
            sa_engine_mod.Engine = object
            sa_mod.create_engine = lambda *a, **kw: (_ for _ in ()).throw(
                AssertionError("create_engine não deve ser chamado neste teste unitário")
            )
            sa_mod.text = lambda sql: sql
            sys.modules["sqlalchemy"] = sa_mod
            sys.modules["sqlalchemy.engine"] = sa_engine_mod
            injected_stubs.extend(["sqlalchemy", "sqlalchemy.engine"])

        exec(compile(source, str(WORKFLOW_PATH), "exec"), module.__dict__)
    finally:
        for mod_name in injected_stubs:
            sys.modules.pop(mod_name, None)

    return module


class _FakeResult:
    def __init__(self, one=None, rows=None):
        self._one = one
        self._rows = rows if rows is not None else []

    def fetchone(self):
        return self._one

    def fetchall(self):
        return self._rows


class _FakeConnection:
    def __init__(
        self,
        events: list[str],
        responses: list[_FakeResult] | None = None,
        execute_error: Exception | None = None,
        close_error: Exception | None = None,
    ):
        self._events = events
        self._responses = list(responses or [])
        self._execute_error = execute_error
        self._close_error = close_error
        self.close_calls = 0

    def execute(self, _sql):
        self._events.append("conn.execute")
        if self._execute_error is not None:
            raise self._execute_error
        return self._responses.pop(0)

    def close(self):
        self.close_calls += 1
        self._events.append("conn.close")
        if self._close_error is not None:
            raise self._close_error


class _FakeEngine:
    def __init__(
        self,
        events: list[str],
        conn: _FakeConnection | None = None,
        connect_error: Exception | None = None,
        dispose_error: Exception | None = None,
    ):
        self._events = events
        self._conn = conn
        self._connect_error = connect_error
        self._dispose_error = dispose_error
        self.connect_calls = 0
        self.dispose_calls = 0

    def connect(self):
        self.connect_calls += 1
        self._events.append("engine.connect")
        if self._connect_error is not None:
            raise self._connect_error
        return self._conn

    def dispose(self):
        self.dispose_calls += 1
        self._events.append("engine.dispose")
        if self._dispose_error is not None:
            raise self._dispose_error


def _nominal_responses() -> list[_FakeResult]:
    return [
        _FakeResult(one=("postgres", "postgres.ropnzcaeyveakxlvnimo", "postgres", True)),
        _FakeResult(rows=[("cron_execution_logs", "r", False, False, "postgres", 0)]),
        _FakeResult(rows=[("d4f8a91c2e03",)]),
    ]


class TestSec40G02ExceptionPreservation(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.guard = _load_real_guard_module()

    def test_1_audit_failure_and_close_failure_preserves_audit_exception(self) -> None:
        events: list[str] = []
        primary = _AuditFailureError("primary audit failure")
        close_err = _CloseFailureError("SENSITIVE_DRIVER_SECRET_TOKEN_CLOSE")
        conn = _FakeConnection(events=events, execute_error=primary, close_error=close_err)
        engine = _FakeEngine(events=events, conn=conn)

        with self.assertRaises(_AuditFailureError) as ctx:
            self.guard.run_catalog_audit(engine, "d4f8a91c2e03", "Preflight", expected_rls=False)

        self.assertIs(ctx.exception, primary)
        self.assertEqual(conn.close_calls, 1)
        self.assertEqual(engine.dispose_calls, 1)
        self.assertEqual(events, ["engine.connect", "conn.execute", "conn.close", "engine.dispose"])
        if hasattr(ctx.exception, "__notes__"):
            notes = "\n".join(ctx.exception.__notes__)
            self.assertIn("cleanup_error(conn.close)=_CloseFailureError", notes)
            self.assertNotIn("SENSITIVE_DRIVER_SECRET_TOKEN_CLOSE", notes)

    def test_2_audit_success_and_close_failure_propagates_close_exception(self) -> None:
        events: list[str] = []
        close_err = _CloseFailureError("close failure on nominal audit")
        conn = _FakeConnection(events=events, responses=_nominal_responses(), close_error=close_err)
        engine = _FakeEngine(events=events, conn=conn)

        with self.assertRaises(_CloseFailureError) as ctx:
            self.guard.run_catalog_audit(engine, "d4f8a91c2e03", "Preflight", expected_rls=False)

        self.assertIs(ctx.exception, close_err)
        self.assertEqual(conn.close_calls, 1)
        self.assertEqual(engine.dispose_calls, 1)
        self.assertEqual(
            events,
            ["engine.connect", "conn.execute", "conn.execute", "conn.execute", "conn.close", "engine.dispose"],
        )

    def test_3_audit_and_close_success_and_dispose_failure_propagates_dispose_exception(self) -> None:
        events: list[str] = []
        dispose_err = _DisposeFailureError("dispose failure on nominal audit")
        conn = _FakeConnection(events=events, responses=_nominal_responses())
        engine = _FakeEngine(events=events, conn=conn, dispose_error=dispose_err)

        with self.assertRaises(_DisposeFailureError) as ctx:
            self.guard.run_catalog_audit(engine, "d4f8a91c2e03", "Preflight", expected_rls=False)

        self.assertIs(ctx.exception, dispose_err)
        self.assertEqual(conn.close_calls, 1)
        self.assertEqual(engine.dispose_calls, 1)
        self.assertEqual(
            events,
            ["engine.connect", "conn.execute", "conn.execute", "conn.execute", "conn.close", "engine.dispose"],
        )

    def test_4_connect_failure_and_dispose_failure_preserves_connect_exception(self) -> None:
        events: list[str] = []
        connect_err = _ConnectFailureError("primary connect failure")
        dispose_err = _DisposeFailureError("SENSITIVE_DRIVER_SECRET_TOKEN_DISPOSE")
        engine = _FakeEngine(events=events, connect_error=connect_err, dispose_error=dispose_err)

        with self.assertRaises(_ConnectFailureError) as ctx:
            self.guard.run_catalog_audit(engine, "d4f8a91c2e03", "Preflight", expected_rls=False)

        self.assertIs(ctx.exception, connect_err)
        self.assertEqual(engine.connect_calls, 1)
        self.assertEqual(engine.dispose_calls, 1)
        self.assertEqual(events, ["engine.connect", "engine.dispose"])
        if hasattr(ctx.exception, "__notes__"):
            notes = "\n".join(ctx.exception.__notes__)
            self.assertIn("cleanup_error(engine.dispose)=_DisposeFailureError", notes)
            self.assertNotIn("SENSITIVE_DRIVER_SECRET_TOKEN_DISPOSE", notes)

    def test_5_audit_success_and_both_close_and_dispose_fail_propagates_close_first(self) -> None:
        events: list[str] = []
        close_err = _CloseFailureError("first cleanup failure")
        dispose_err = _DisposeFailureError("SENSITIVE_SECOND_DISPOSE_MSG")
        conn = _FakeConnection(events=events, responses=_nominal_responses(), close_error=close_err)
        engine = _FakeEngine(events=events, conn=conn, dispose_error=dispose_err)

        with self.assertRaises(_CloseFailureError) as ctx:
            self.guard.run_catalog_audit(engine, "d4f8a91c2e03", "Preflight", expected_rls=False)

        self.assertIs(ctx.exception, close_err)
        self.assertEqual(conn.close_calls, 1)
        self.assertEqual(engine.dispose_calls, 1)
        self.assertEqual(
            events,
            ["engine.connect", "conn.execute", "conn.execute", "conn.execute", "conn.close", "engine.dispose"],
        )
        if hasattr(ctx.exception, "__notes__"):
            notes = "\n".join(ctx.exception.__notes__)
            self.assertIn("secondary_cleanup_error(engine.dispose)=_DisposeFailureError", notes)
            self.assertNotIn("SENSITIVE_SECOND_DISPOSE_MSG", notes)

    def test_6_audit_failure_and_both_close_and_dispose_fail_preserves_audit_exception(self) -> None:
        events: list[str] = []
        primary = _AuditFailureError("primary audit failure triple fault")
        close_err = _CloseFailureError("SENSITIVE_TRIPLE_CLOSE")
        dispose_err = _DisposeFailureError("SENSITIVE_TRIPLE_DISPOSE")
        conn = _FakeConnection(events=events, execute_error=primary, close_error=close_err)
        engine = _FakeEngine(events=events, conn=conn, dispose_error=dispose_err)

        with self.assertRaises(_AuditFailureError) as ctx:
            self.guard.run_catalog_audit(engine, "d4f8a91c2e03", "Preflight", expected_rls=False)

        self.assertIs(ctx.exception, primary)
        self.assertEqual(conn.close_calls, 1)
        self.assertEqual(engine.dispose_calls, 1)
        self.assertEqual(events, ["engine.connect", "conn.execute", "conn.close", "engine.dispose"])
        if hasattr(ctx.exception, "__notes__"):
            notes = "\n".join(ctx.exception.__notes__)
            self.assertIn("cleanup_error(conn.close)=_CloseFailureError", notes)
            self.assertIn("cleanup_error(engine.dispose)=_DisposeFailureError", notes)
            self.assertNotIn("SENSITIVE_TRIPLE_CLOSE", notes)
            self.assertNotIn("SENSITIVE_TRIPLE_DISPOSE", notes)


if __name__ == "__main__":
    unittest.main()
