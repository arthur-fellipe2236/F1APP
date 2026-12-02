"""Persistent unit tests for SEC-40 Migration Guard validators and engine builder.

Covers `_validate_dns_hostname`, `_validate_supavisor_pooler_host`,
`_validate_strict_query_string`, `_validate_and_decode_credentials`, and
`build_validated_sqlalchemy_engine` directly against the real heredoc in
`.github/workflows/db-upgrade.yml`, 100% offline with synthetic test values.
"""

from __future__ import annotations

import os
import unittest
from unittest.mock import patch

try:
    from _sec40_guard_test_helper import (
        EXPECTED_PROJECT_REF,
        load_real_guard_module,
    )
except ImportError:
    from ._sec40_guard_test_helper import (
        EXPECTED_PROJECT_REF,
        load_real_guard_module,
    )


DIRECT_HOST = f"db.{EXPECTED_PROJECT_REF}.supabase.co"
POOLER_HOST = "aws-0-sa-east-1.pooler.supabase.com"
POOLER_USER = f"postgres.{EXPECTED_PROJECT_REF}"


class TestDnsHostnameValidator(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.guard = load_real_guard_module("_sec40_g04_dns_guard")

    def test_accepts_valid_hostnames(self) -> None:
        max_label = "a" * 63
        max_253_host = f"{max_label}.{max_label}.{max_label}.{'b' * 61}"
        self.assertEqual(len(max_253_host), 253)

        valid_hosts = [
            DIRECT_HOST,
            POOLER_HOST,
            "a.b",
            "db-1.example.com",
            max_253_host,
        ]
        for host in valid_hosts:
            with self.subTest(host=host):
                self.guard._validate_dns_hostname(host)

    def test_rejects_invalid_hostnames(self) -> None:
        too_long_host = ".".join(["a" * 63] * 4)  # 255 chars
        too_long_label = f"{'a' * 64}.example.com"
        invalid_cases = [
            ("empty", ""),
            ("too_long_host", too_long_host),
            ("trailing_dot", f"{DIRECT_HOST}."),
            ("percent_escape", "db.%72opnz.supabase.co"),
            ("single_label", "localhost"),
            ("empty_label", "db..supabase.co"),
            ("leading_dot", ".supabase.co"),
            ("too_long_label", too_long_label),
            ("uppercase", "DB.supabase.co"),
            ("leading_hyphen", "-db.supabase.co"),
            ("trailing_hyphen", "db-.supabase.co"),
            ("underscore", "db_1.supabase.co"),
        ]
        for label, host in invalid_cases:
            with self.subTest(case=label):
                with self.assertRaisesRegex(ValueError, "ERR_URI_HOST"):
                    self.guard._validate_dns_hostname(host)


class TestSupavisorPoolerHostValidator(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.guard = load_real_guard_module("_sec40_g04_pooler_guard")

    def test_accepts_approved_regional_pooler(self) -> None:
        for host in (
            "aws-0-sa-east-1.pooler.supabase.com",
            "aws-0-us-east-1.pooler.supabase.com",
            "aws-0-eu-central-2.pooler.supabase.com",
        ):
            with self.subTest(host=host):
                self.guard._validate_supavisor_pooler_host(host, host)

    def test_rejects_missing_or_invalid_approved_host(self) -> None:
        cases = [
            ("empty_approved", POOLER_HOST, "", "ERR_POOLER_PENDING"),
            ("uppercase_approved", POOLER_HOST, "AWS-0-sa-east-1.pooler.supabase.com", "ERR_POOLER_VAR_FORMAT"),
            ("leading_space", POOLER_HOST, f" {POOLER_HOST}", "ERR_POOLER_VAR_FORMAT"),
            ("trailing_space", POOLER_HOST, f"{POOLER_HOST} ", "ERR_POOLER_VAR_FORMAT"),
            ("internal_space", POOLER_HOST, "aws-0-sa east-1.pooler.supabase.com", "ERR_POOLER_VAR_FORMAT"),
            ("dns_invalid_trailing_dot", POOLER_HOST, f"{POOLER_HOST}.", "ERR_URI_HOST"),
            ("wrong_suffix", POOLER_HOST, "aws-0-sa-east-1.pooler.example.com", "ERR_POOLER_VAR_STRUCTURE"),
            ("extra_subdomain", POOLER_HOST, "x.aws-0-sa-east-1.pooler.supabase.com", "ERR_POOLER_VAR_STRUCTURE"),
            ("wrong_region_prefix", POOLER_HOST, "aws-1-sa-east-1.pooler.supabase.com", "ERR_POOLER_VAR_PREFIX"),
            ("non_aws_prefix", POOLER_HOST, "gcp-0-sa-east-1.pooler.supabase.com", "ERR_POOLER_VAR_PREFIX"),
            (
                "host_mismatch",
                "aws-0-us-east-1.pooler.supabase.com",
                "aws-0-sa-east-1.pooler.supabase.com",
                "ERR_POOLER_MISMATCH",
            ),
        ]
        for label, hostname, approved, expected_code in cases:
            with self.subTest(case=label):
                with self.assertRaisesRegex(ValueError, expected_code):
                    self.guard._validate_supavisor_pooler_host(hostname, approved)


class TestStrictQueryStringValidator(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.guard = load_real_guard_module("_sec40_g04_query_guard")

    def test_accepts_only_approved_sslmodes(self) -> None:
        expected = {
            "sslmode=require": "require",
            "sslmode=verify-ca": "verify-ca",
            "sslmode=verify-full": "verify-full",
        }
        for raw, mode in expected.items():
            with self.subTest(query=raw):
                self.assertEqual(self.guard._validate_strict_query_string(raw), mode)

    def test_rejects_missing_insecure_or_extra_query_params(self) -> None:
        invalid_queries = [
            "",
            "sslmode=disable",
            "sslmode=allow",
            "sslmode=prefer",
            "sslmode=require&application_name=test",
            "sslmode=require&sslmode=require",
            "SSLMODE=require",
            "sslmode=REQUIRE",
            "?sslmode=require",
        ]
        for raw in invalid_queries:
            with self.subTest(query=raw):
                with self.assertRaisesRegex(ValueError, "ERR_URI_QUERY"):
                    self.guard._validate_strict_query_string(raw)


class TestCredentialsValidator(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.guard = load_real_guard_module("_sec40_g04_cred_guard")

    def test_decodes_valid_credentials_including_percent_escapes_and_colons(self) -> None:
        user, pwd = self.guard._validate_and_decode_credentials(
            "postgres:dummy%40pass%3A123%25%C3%A9",
            expected_username="postgres",
        )
        self.assertEqual(user, "postgres")
        self.assertEqual(pwd, "dummy@pass:123%é")

        user2, pwd2 = self.guard._validate_and_decode_credentials(
            f"{POOLER_USER}:part1:part2",
            expected_username=POOLER_USER,
        )
        self.assertEqual(user2, POOLER_USER)
        self.assertEqual(pwd2, "part1:part2")

    def test_rejects_malformed_or_mismatched_credentials(self) -> None:
        cases = [
            ("empty", "", "postgres", "ERR_URI_AUTH"),
            ("raw_at_sign", "postgres:pa@ss", "postgres", "ERR_URI_AUTH"),
            ("truncated_percent", "postgres:pass%2", "postgres", "ERR_URI_AUTH"),
            ("trailing_percent", "postgres:pass%", "postgres", "ERR_URI_AUTH"),
            ("non_hex_percent", "postgres:pass%ZZ", "postgres", "ERR_URI_AUTH"),
            ("missing_colon", "postgres", "postgres", "ERR_URI_AUTH"),
            ("empty_password", "postgres:", "postgres", "ERR_URI_AUTH"),
            ("invalid_utf8", "postgres:%FF%FE", "postgres", "ERR_URI_AUTH"),
            ("wrong_username", "otheruser:dummy_pass", "postgres", "ERR_URI_USER"),
            ("encoded_wrong_username", "postgre%78:dummy_pass", "postgres", "ERR_URI_USER"),
        ]
        for label, raw, expected_user, expected_code in cases:
            with self.subTest(case=label):
                with self.assertRaisesRegex(ValueError, expected_code):
                    self.guard._validate_and_decode_credentials(raw, expected_username=expected_user)


class TestBuildValidatedSqlalchemyEngine(unittest.TestCase):
    def _load_guard_with_spies(self):
        captured: dict[str, list] = {"url_calls": [], "engine_calls": []}

        def _fake_url_create(**kwargs):
            captured["url_calls"].append(kwargs)
            return {"built_url": kwargs}

        def _fake_create_engine(url, **kwargs):
            captured["engine_calls"].append({"url": url, "kwargs": kwargs})
            return {"fake_engine": True, "url": url, "kwargs": kwargs}

        guard = load_real_guard_module(
            "_sec40_g04_builder_guard",
            fake_url_create=_fake_url_create,
            fake_create_engine=_fake_create_engine,
        )
        return guard, captured

    def test_direct_connection_valid_variants(self) -> None:
        variants = [
            ("postgres", "", "sslmode=require", "require"),
            ("postgresql", ":5432", "sslmode=verify-ca", "verify-ca"),
            ("postgresql+psycopg2", ":5432", "sslmode=verify-full", "verify-full"),
        ]
        for scheme, port_part, query, expected_ssl in variants:
            with self.subTest(scheme=scheme, port=port_part, ssl=expected_ssl):
                guard, captured = self._load_guard_with_spies()
                uri = f"{scheme}://postgres:synth%40pass@{DIRECT_HOST}{port_part}/postgres?{query}"
                with patch.dict(os.environ, {}, clear=False):
                    os.environ.pop("SUPABASE_APPROVED_POOLER_HOST", None)
                    engine, meta = guard.build_validated_sqlalchemy_engine(uri)

                self.assertTrue(engine["fake_engine"])
                self.assertEqual(len(captured["url_calls"]), 1)
                self.assertEqual(len(captured["engine_calls"]), 1)

                url_kwargs = captured["url_calls"][0]
                self.assertEqual(url_kwargs["drivername"], "postgresql+psycopg2")
                self.assertEqual(url_kwargs["username"], "postgres")
                self.assertEqual(url_kwargs["password"], "synth@pass")
                self.assertEqual(url_kwargs["host"], DIRECT_HOST)
                self.assertEqual(url_kwargs["port"], 5432)
                self.assertEqual(url_kwargs["database"], "postgres")
                self.assertEqual(url_kwargs["query"], {"sslmode": expected_ssl})

                connect_args = captured["engine_calls"][0]["kwargs"]["connect_args"]
                self.assertEqual(connect_args["connect_timeout"], 10)
                self.assertEqual(connect_args["options"], "-c lock_timeout=10s -c statement_timeout=30s")

                self.assertEqual(
                    meta,
                    {
                        "mode": "Direct Connection (Port 5432)",
                        "hostname": DIRECT_HOST,
                        "username": "postgres",
                        "port": 5432,
                        "dbname": "postgres",
                        "sslmode": expected_ssl,
                    },
                )

    def test_supavisor_pooler_valid_ports_5432_and_6543(self) -> None:
        for port in (5432, 6543):
            with self.subTest(port=port):
                guard, captured = self._load_guard_with_spies()
                uri = f"postgresql://{POOLER_USER}:synth_pass@{POOLER_HOST}:{port}/postgres?sslmode=require"
                with patch.dict(os.environ, {"SUPABASE_APPROVED_POOLER_HOST": POOLER_HOST}, clear=False):
                    engine, meta = guard.build_validated_sqlalchemy_engine(uri)

                self.assertTrue(engine["fake_engine"])
                self.assertEqual(len(captured["engine_calls"]), 1)
                self.assertEqual(captured["url_calls"][0]["username"], POOLER_USER)
                self.assertEqual(captured["url_calls"][0]["port"], port)
                self.assertEqual(meta["mode"], f"Supavisor Pooler (Port {port})")
                self.assertEqual(meta["hostname"], POOLER_HOST)
                self.assertEqual(meta["port"], port)

    def test_rejects_invalid_uris_without_creating_engine(self) -> None:
        cases = [
            ("empty_uri", "", {}, "ERR_URI_INIT"),
            ("none_uri", None, {}, "ERR_URI_INIT"),
            ("leading_space", f" postgresql://postgres:p@{DIRECT_HOST}:5432/postgres?sslmode=require", {}, "ERR_URI_FORMAT"),
            ("trailing_space", f"postgresql://postgres:p@{DIRECT_HOST}:5432/postgres?sslmode=require ", {}, "ERR_URI_FORMAT"),
            ("internal_space", f"postgresql://postgres:p a@{DIRECT_HOST}:5432/postgres?sslmode=require", {}, "ERR_URI_FORMAT"),
            ("control_newline", f"postgresql://postgres:p\n@{DIRECT_HOST}:5432/postgres?sslmode=require", {}, "ERR_URI_FORMAT"),
            ("control_del", f"postgresql://postgres:p\x7f@{DIRECT_HOST}:5432/postgres?sslmode=require", {}, "ERR_URI_FORMAT"),
            ("fragment", f"postgresql://postgres:p@{DIRECT_HOST}:5432/postgres?sslmode=require#frag", {}, "ERR_URI_FORMAT"),
            ("rfc3986_syntax", "postgresql://[invalid-ipv6/postgres?sslmode=require", {}, "ERR_URI_SYNTAX"),
            ("bad_scheme_mysql", f"mysql://postgres:p@{DIRECT_HOST}:5432/postgres?sslmode=require", {}, "ERR_URI_SCHEME"),
            ("bad_scheme_asyncpg", f"postgresql+asyncpg://postgres:p@{DIRECT_HOST}:5432/postgres?sslmode=require", {}, "ERR_URI_SCHEME"),
            ("bad_scheme_http", f"http://postgres:p@{DIRECT_HOST}:5432/postgres?sslmode=require", {}, "ERR_URI_SCHEME"),
            ("wrong_path", f"postgresql://postgres:p@{DIRECT_HOST}:5432/otherdb?sslmode=require", {}, "ERR_URI_PATH"),
            ("missing_query", f"postgresql://postgres:p@{DIRECT_HOST}:5432/postgres", {}, "ERR_URI_QUERY"),
            ("no_at_sign", f"postgresql://{DIRECT_HOST}:5432/postgres?sslmode=require", {}, "ERR_URI_NETLOC"),
            ("two_at_signs", f"postgresql://postgres:p@a@{DIRECT_HOST}:5432/postgres?sslmode=require", {}, "ERR_URI_NETLOC"),
            ("non_digit_port", f"postgresql://postgres:p@{DIRECT_HOST}:abc/postgres?sslmode=require", {}, "ERR_URI_PORT"),
            ("leading_zero_port", f"postgresql://postgres:p@{DIRECT_HOST}:05432/postgres?sslmode=require", {}, "ERR_URI_PORT"),
            ("zero_port", f"postgresql://postgres:p@{DIRECT_HOST}:0/postgres?sslmode=require", {}, "ERR_URI_PORT"),
            ("port_above_65535", f"postgresql://postgres:p@{DIRECT_HOST}:65536/postgres?sslmode=require", {}, "ERR_URI_PORT"),
            ("invalid_host", "postgresql://postgres:p@bad_host.supabase.co:5432/postgres?sslmode=require", {}, "ERR_URI_HOST"),
            ("direct_wrong_port_6543", f"postgresql://postgres:p@{DIRECT_HOST}:6543/postgres?sslmode=require", {}, "ERR_TOPOLOGY_MISMATCH"),
            ("wrong_project_ref", "postgresql://postgres:p@db.otherprojectref00000.supabase.co:5432/postgres?sslmode=require", {}, "ERR_TOPOLOGY_MISMATCH"),
            ("pooler_without_port", f"postgresql://{POOLER_USER}:p@{POOLER_HOST}/postgres?sslmode=require", {"SUPABASE_APPROVED_POOLER_HOST": POOLER_HOST}, "ERR_TOPOLOGY_MISMATCH"),
            ("pooler_wrong_port", f"postgresql://{POOLER_USER}:p@{POOLER_HOST}:5433/postgres?sslmode=require", {"SUPABASE_APPROVED_POOLER_HOST": POOLER_HOST}, "ERR_TOPOLOGY_MISMATCH"),
            ("pooler_missing_env", f"postgresql://{POOLER_USER}:p@{POOLER_HOST}:6543/postgres?sslmode=require", {"SUPABASE_APPROVED_POOLER_HOST": ""}, "ERR_POOLER_PENDING"),
            ("pooler_mismatched_env", f"postgresql://{POOLER_USER}:p@{POOLER_HOST}:6543/postgres?sslmode=require", {"SUPABASE_APPROVED_POOLER_HOST": "aws-0-us-east-1.pooler.supabase.com"}, "ERR_POOLER_MISMATCH"),
            ("direct_with_pooler_user", f"postgresql://{POOLER_USER}:p@{DIRECT_HOST}:5432/postgres?sslmode=require", {}, "ERR_URI_USER"),
            ("pooler_with_direct_user", f"postgresql://postgres:p@{POOLER_HOST}:6543/postgres?sslmode=require", {"SUPABASE_APPROVED_POOLER_HOST": POOLER_HOST}, "ERR_URI_USER"),
        ]

        for label, uri, env_override, expected_code in cases:
            with self.subTest(case=label):
                guard, captured = self._load_guard_with_spies()
                with patch.dict(os.environ, env_override, clear=False):
                    if "SUPABASE_APPROVED_POOLER_HOST" not in env_override:
                        os.environ.pop("SUPABASE_APPROVED_POOLER_HOST", None)
                    with self.assertRaisesRegex(ValueError, expected_code):
                        guard.build_validated_sqlalchemy_engine(uri)
                self.assertEqual(captured["engine_calls"], [])
                self.assertEqual(captured["url_calls"], [])


if __name__ == "__main__":
    unittest.main()
