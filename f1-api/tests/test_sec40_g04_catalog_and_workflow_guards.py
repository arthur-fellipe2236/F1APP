"""Persistent unit tests for `run_catalog_audit` branches and workflow guards.

Validates every catalog audit branch (Preflight & Post-validation) against the
real `db_migration_guard.py` heredoc extracted from
`.github/workflows/db-upgrade.yml`, plus static/behavioral checks on workflow
security controls (`EVENT_REF`, `EVENT_SHA`, `EXPECTED_GUARD_SHA`, and
hardening invariants), 100% offline.
"""

from __future__ import annotations

import contextlib
import io
import re
import unittest

try:
    from _sec40_guard_test_helper import (
        EXPECTED_GUARD_SHA,
        EXPECTED_PROJECT_REF,
        WORKFLOW_PATH,
        FakeConnection,
        FakeEngine,
        FakeResult,
        compute_sha256,
        extract_real_guard_source,
        extract_workflow_expected_guard_sha,
        load_real_guard_module,
    )
except ImportError:
    from ._sec40_guard_test_helper import (
        EXPECTED_GUARD_SHA,
        EXPECTED_PROJECT_REF,
        WORKFLOW_PATH,
        FakeConnection,
        FakeEngine,
        FakeResult,
        compute_sha256,
        extract_real_guard_source,
        extract_workflow_expected_guard_sha,
        load_real_guard_module,
    )


PREFLIGHT_REV = "d4f8a91c2e03"
POST_REV = "e4f9b2c8a170"


def _make_nominal_results(
    *,
    curr_db: str = "postgres",
    sess_user: str | None = "postgres",
    curr_user: str = "postgres",
    is_bypass: object = True,
    relname: str = "cron_execution_logs",
    relkind: str = "r",
    rls_active: bool = True,
    force_rls: bool = False,
    owner_name: str = "postgres",
    policy_count: int = 0,
    revision: str = POST_REV,
) -> list[FakeResult]:
    return [
        FakeResult(one=(curr_db, sess_user, curr_user, is_bypass)),
        FakeResult(many=[(relname, relkind, rls_active, force_rls, owner_name, policy_count)]),
        FakeResult(many=[(revision,)]),
    ]


class TestRunCatalogAuditFunctional(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.guard = load_real_guard_module("_sec40_g04_catalog_guard")

    def _run_silent(self, engine: FakeEngine, *, expected_revision: str, stage_name: str, expected_rls: bool) -> str:
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            self.guard.run_catalog_audit(
                engine,
                expected_revision=expected_revision,
                stage_name=stage_name,
                expected_rls=expected_rls,
            )
        return buf.getvalue()

    def test_nominal_preflight_rls_false(self) -> None:
        conn = FakeConnection(
            _make_nominal_results(
                sess_user="postgres",
                rls_active=False,
                revision=PREFLIGHT_REV,
            )
        )
        engine = FakeEngine(conn=conn)
        output = self._run_silent(
            engine,
            expected_revision=PREFLIGHT_REV,
            stage_name="Preflight",
            expected_rls=False,
        )
        self.assertIn("[Preflight] Auth:", output)
        self.assertIn("[Preflight] Tabela:", output)
        self.assertIn(f"[Preflight] Alembic Version: '{PREFLIGHT_REV}'", output)
        self.assertEqual(len(conn.executed_sql), 3)
        self.assertEqual(conn.close_calls, 1)
        self.assertEqual(engine.dispose_calls, 1)

    def test_nominal_post_validation_rls_true_and_pooler_session_user(self) -> None:
        conn = FakeConnection(
            _make_nominal_results(
                sess_user=f"  postgres.{EXPECTED_PROJECT_REF}  ",
                rls_active=True,
                revision=POST_REV,
            )
        )
        engine = FakeEngine(conn=conn)
        output = self._run_silent(
            engine,
            expected_revision=POST_REV,
            stage_name="Post-validation",
            expected_rls=True,
        )
        self.assertIn("[Post-validation] Auth:", output)
        self.assertIn(f"[Post-validation] Alembic Version: '{POST_REV}'", output)
        self.assertEqual(len(conn.executed_sql), 3)
        self.assertEqual(conn.close_calls, 1)
        self.assertEqual(engine.dispose_calls, 1)

    def test_all_catalog_audit_failure_branches_cleanup_resources(self) -> None:
        failure_cases: list[tuple[str, list[FakeResult], str, bool, str]] = [
            (
                "auth_lookup_empty",
                [FakeResult(one=None)],
                POST_REV,
                True,
                "ERR_AUTH_LOOKUP",
            ),
            (
                "auth_wrong_db",
                _make_nominal_results(curr_db="staging"),
                POST_REV,
                True,
                "ERR_AUTH_DB",
            ),
            (
                "auth_wrong_user",
                _make_nominal_results(curr_user="authenticator"),
                POST_REV,
                True,
                "ERR_AUTH_USER",
            ),
            (
                "auth_bypass_false",
                _make_nominal_results(is_bypass=False),
                POST_REV,
                True,
                "ERR_AUTH_BYPASS",
            ),
            (
                "auth_bypass_non_bool_truthy",
                _make_nominal_results(is_bypass=1),
                POST_REV,
                True,
                "ERR_AUTH_BYPASS",
            ),
            (
                "auth_session_user_none",
                _make_nominal_results(sess_user=None),
                POST_REV,
                True,
                "ERR_AUTH_SESSION_USER_EMPTY",
            ),
            (
                "auth_session_user_blank",
                _make_nominal_results(sess_user="   "),
                POST_REV,
                True,
                "ERR_AUTH_SESSION_USER_EMPTY",
            ),
            (
                "auth_session_user_unexpected",
                _make_nominal_results(sess_user="postgres.wrongref"),
                POST_REV,
                True,
                "ERR_AUTH_SESSION_USER",
            ),
            (
                "table_count_zero",
                [
                    FakeResult(one=("postgres", "postgres", "postgres", True)),
                    FakeResult(many=[]),
                ],
                POST_REV,
                True,
                "ERR_TABLE_COUNT",
            ),
            (
                "table_count_two",
                [
                    FakeResult(one=("postgres", "postgres", "postgres", True)),
                    FakeResult(
                        many=[
                            ("cron_execution_logs", "r", True, False, "postgres", 0),
                            ("cron_execution_logs", "r", True, False, "postgres", 0),
                        ]
                    ),
                ],
                POST_REV,
                True,
                "ERR_TABLE_COUNT",
            ),
            (
                "table_kind_not_ordinary",
                _make_nominal_results(relkind="v"),
                POST_REV,
                True,
                "ERR_TABLE_KIND",
            ),
            (
                "table_wrong_owner",
                _make_nominal_results(owner_name="supabase_admin"),
                POST_REV,
                True,
                "ERR_TABLE_OWNER",
            ),
            (
                "table_rls_unexpected_true_in_preflight",
                _make_nominal_results(rls_active=True, revision=PREFLIGHT_REV),
                PREFLIGHT_REV,
                False,
                "ERR_TABLE_RLS",
            ),
            (
                "table_rls_unexpected_false_in_post",
                _make_nominal_results(rls_active=False, revision=POST_REV),
                POST_REV,
                True,
                "ERR_TABLE_RLS",
            ),
            (
                "table_force_rls_true",
                _make_nominal_results(force_rls=True),
                POST_REV,
                True,
                "ERR_TABLE_FORCE",
            ),
            (
                "table_nonzero_policies",
                _make_nominal_results(policy_count=1),
                POST_REV,
                True,
                "ERR_TABLE_POLICIES",
            ),
            (
                "alembic_count_zero",
                [
                    FakeResult(one=("postgres", "postgres", "postgres", True)),
                    FakeResult(many=[("cron_execution_logs", "r", True, False, "postgres", 0)]),
                    FakeResult(many=[]),
                ],
                POST_REV,
                True,
                "ERR_ALEMBIC_COUNT",
            ),
            (
                "alembic_count_two",
                [
                    FakeResult(one=("postgres", "postgres", "postgres", True)),
                    FakeResult(many=[("cron_execution_logs", "r", True, False, "postgres", 0)]),
                    FakeResult(many=[(POST_REV,), (PREFLIGHT_REV,)]),
                ],
                POST_REV,
                True,
                "ERR_ALEMBIC_COUNT",
            ),
            (
                "alembic_wrong_revision",
                _make_nominal_results(revision="000000000000"),
                POST_REV,
                True,
                "ERR_ALEMBIC_REVISION",
            ),
        ]

        for label, results, expected_rev, expected_rls, expected_code in failure_cases:
            with self.subTest(case=label):
                conn = FakeConnection(results)
                engine = FakeEngine(conn=conn)
                with self.assertRaisesRegex(RuntimeError, expected_code):
                    self._run_silent(
                        engine,
                        expected_revision=expected_rev,
                        stage_name="AuditTest",
                        expected_rls=expected_rls,
                    )
                self.assertEqual(conn.close_calls, 1)
                self.assertEqual(engine.dispose_calls, 1)


class TestWorkflowSecurityGuards(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.workflow_text = WORKFLOW_PATH.read_text(encoding="utf-8")
        cls.guard_source = extract_real_guard_source()

    def test_expected_guard_sha_matches_embedded_heredoc_and_rejects_tampering(self) -> None:
        declared_sha = extract_workflow_expected_guard_sha()
        actual_sha = compute_sha256(self.guard_source)
        self.assertEqual(declared_sha, EXPECTED_GUARD_SHA)
        self.assertEqual(actual_sha, declared_sha)

        tampered_sha = compute_sha256(self.guard_source + "# tampered\n")
        self.assertNotEqual(tampered_sha, declared_sha)

        self.assertIn('ACTUAL_SHA="$(sha256sum "$TARGET_DIR/db_migration_guard.py" | awk \'{print $1}\')"', self.workflow_text)
        self.assertIn('if [ "$ACTUAL_SHA" != "$EXPECTED_GUARD_SHA" ]; then', self.workflow_text)

    def test_workflow_hardening_invariants_present(self) -> None:
        required_snippets = [
            "workflow_dispatch:",
            "contents: read",
            "cancel-in-progress: false",
            "if: github.ref == 'refs/heads/main'",
            "environment: Production",
            "timeout-minutes: 10",
            "persist-credentials: false",
            "uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683",
            "uses: actions/setup-python@42375524e23c412d93fb67b49958b491fce71c38",
            'expected_revision="d4f8a91c2e03", stage_name="Preflight", expected_rls=False',
            'expected_revision="e4f9b2c8a170", stage_name="Post-validation", expected_rls=True',
        ]
        for snippet in required_snippets:
            with self.subTest(snippet=snippet):
                self.assertIn(snippet, self.workflow_text)

    def test_event_ref_and_event_sha_validation_rules(self) -> None:
        self.assertIn('if [ "$EVENT_REF" != "refs/heads/main" ]; then', self.workflow_text)
        sha_regex_pattern = r"^[0-9a-f]{40}$"
        self.assertIn(f'if ! [[ "$EVENT_SHA" =~ {sha_regex_pattern} ]]; then', self.workflow_text)

        compiled = re.compile(sha_regex_pattern)
        self.assertIsNotNone(compiled.match("a" * 40))
        self.assertIsNotNone(compiled.match("0123456789abcdef" * 2 + "01234567"))
        for bad_sha in ("", "a" * 39, "a" * 41, "A" * 40, "g" * 40, "main", "1234; rm -rf /"):
            with self.subTest(bad_sha=bad_sha):
                self.assertIsNone(compiled.match(bad_sha))

    def test_ephemeral_guard_steps_use_python_b_and_no_sys_path_insert(self) -> None:
        self.assertEqual(self.workflow_text.count("python -B - << 'EOF'"), 2)
        self.assertEqual(self.workflow_text.count("importlib.util.spec_from_file_location"), 2)
        self.assertNotIn("sys.path.insert", self.workflow_text)


if __name__ == "__main__":
    unittest.main()
