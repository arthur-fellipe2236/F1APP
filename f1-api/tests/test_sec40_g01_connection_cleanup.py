"""OP-DROPBOX-11 — Teste unitário isolado dedicado ao SEC40-G01.

Exercita diretamente a implementação real de `run_catalog_audit` extraída em
memória do heredoc `db_migration_guard.py` em `.github/workflows/db-upgrade.yml`,
sem conexão real, sem rede, sem banco de dados e sem efeitos colaterais.
"""

from __future__ import annotations

import hashlib
import sys
import types
import unittest
from pathlib import Path


WORKFLOW_PATH = Path(__file__).resolve().parents[2] / ".github" / "workflows" / "db-upgrade.yml"
EXPECTED_GUARD_SHA = "a37d61136c6781afc4e374782ee576fd1cc979425b95513d4981e9136028e351"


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

    module = types.ModuleType("db_migration_guard_real")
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
    def __init__(self, events: list[str], responses: list[_FakeResult] | None = None, execute_error: Exception | None = None):
        self._events = events
        self._responses = list(responses or [])
        self._execute_error = execute_error
        self.close_calls = 0

    def execute(self, _sql):
        self._events.append("conn.execute")
        if self._execute_error is not None:
            raise self._execute_error
        return self._responses.pop(0)

    def close(self):
        self.close_calls += 1
        self._events.append("conn.close")


class _FakeEngine:
    def __init__(self, events: list[str], conn: _FakeConnection | None = None, connect_error: Exception | None = None):
        self._events = events
        self._conn = conn
        self._connect_error = connect_error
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


class TestSec40G01ConnectionCleanup(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.guard = _load_real_guard_module()

    def test_scenario_a_connect_failure_disposes_engine_without_closing_none_conn(self) -> None:
        events: list[str] = []
        engine = _FakeEngine(
            events=events,
            connect_error=RuntimeError("simulated engine.connect failure"),
        )

        with self.assertRaisesRegex(RuntimeError, "simulated engine.connect failure"):
            self.guard.run_catalog_audit(
                engine,
                expected_revision="d4f8a91c2e03",
                stage_name="Preflight",
                expected_rls=False,
            )

        self.assertEqual(engine.connect_calls, 1)
        self.assertEqual(engine.dispose_calls, 1)
        self.assertEqual(events, ["engine.connect", "engine.dispose"])

    def test_scenario_b_successful_audit_closes_conn_and_disposes_engine(self) -> None:
        events: list[str] = []
        conn = _FakeConnection(
            events=events,
            responses=[
                _FakeResult(one=("postgres", "postgres.ropnzcaeyveakxlvnimo", "postgres", True)),
                _FakeResult(rows=[("cron_execution_logs", "r", False, False, "postgres", 0)]),
                _FakeResult(rows=[("d4f8a91c2e03",)]),
            ],
        )
        engine = _FakeEngine(events=events, conn=conn)

        self.guard.run_catalog_audit(
            engine,
            expected_revision="d4f8a91c2e03",
            stage_name="Preflight",
            expected_rls=False,
        )

        self.assertEqual(engine.connect_calls, 1)
        self.assertEqual(conn.close_calls, 1)
        self.assertEqual(engine.dispose_calls, 1)
        self.assertEqual(
            events,
            [
                "engine.connect",
                "conn.execute",
                "conn.execute",
                "conn.execute",
                "conn.close",
                "engine.dispose",
            ],
        )

    def test_scenario_c_query_failure_preserves_exception_closes_conn_and_disposes_engine(self) -> None:
        events: list[str] = []
        conn = _FakeConnection(
            events=events,
            execute_error=RuntimeError("simulated audit query failure"),
        )
        engine = _FakeEngine(events=events, conn=conn)

        with self.assertRaisesRegex(RuntimeError, "simulated audit query failure"):
            self.guard.run_catalog_audit(
                engine,
                expected_revision="d4f8a91c2e03",
                stage_name="Preflight",
                expected_rls=False,
            )

        self.assertEqual(engine.connect_calls, 1)
        self.assertEqual(conn.close_calls, 1)
        self.assertEqual(engine.dispose_calls, 1)
        self.assertEqual(
            events,
            ["engine.connect", "conn.execute", "conn.close", "engine.dispose"],
        )


if __name__ == "__main__":
    unittest.main()
