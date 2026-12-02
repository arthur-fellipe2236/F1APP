"""Shared offline test scaffolding for the SEC-40 Migration Guard suite.

Extracts the real `db_migration_guard.py` heredoc from
`.github/workflows/db-upgrade.yml`, verifies its SHA-256 integrity, and loads
it in memory with lightweight SQLAlchemy stubs so every SEC-40 test runs
100% offline without external dependencies, database access, or network calls.
"""

from __future__ import annotations

import hashlib
import re
import sys
import types
from pathlib import Path
from typing import Any, Callable


WORKFLOW_PATH = Path(__file__).resolve().parents[2] / ".github" / "workflows" / "db-upgrade.yml"
EXPECTED_GUARD_SHA = "a37d61136c6781afc4e374782ee576fd1cc979425b95513d4981e9136028e351"
EXPECTED_PROJECT_REF = "ropnzcaeyveakxlvnimo"


def extract_real_guard_source(workflow_path: Path = WORKFLOW_PATH) -> str:
    """Extract the exact db_migration_guard.py heredoc from db-upgrade.yml."""
    lines = workflow_path.read_text(encoding="utf-8").splitlines()
    start_marker = 'cat << \'EOF\' > "$TARGET_DIR/db_migration_guard.py"'
    start_idx = None
    for idx, line in enumerate(lines):
        if start_marker in line:
            start_idx = idx + 1
            break
    if start_idx is None:
        raise AssertionError("Guard heredoc start marker not found in db-upgrade.yml")

    guard_lines: list[str] = []
    found_end = False
    for line in lines[start_idx:]:
        if line.strip() == "EOF":
            found_end = True
            break
        guard_lines.append(line[10:] if line.startswith(" " * 10) else line)

    if not found_end:
        raise AssertionError("Guard heredoc EOF marker not found in db-upgrade.yml")

    return "\n".join(guard_lines) + "\n"


def extract_workflow_expected_guard_sha(workflow_path: Path = WORKFLOW_PATH) -> str:
    """Read EXPECTED_GUARD_SHA declared in db-upgrade.yml."""
    text = workflow_path.read_text(encoding="utf-8")
    match = re.search(r'EXPECTED_GUARD_SHA:\s*"([0-9a-f]{64})"', text)
    if not match:
        raise AssertionError("EXPECTED_GUARD_SHA declaration not found in db-upgrade.yml")
    return match.group(1)


def compute_sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def load_real_guard_module(
    module_name: str = "_sec40_guard_under_test",
    fake_url_create: Callable[..., Any] | None = None,
    fake_create_engine: Callable[..., Any] | None = None,
    workflow_path: Path = WORKFLOW_PATH,
) -> types.ModuleType:
    """Load the real Guard module in memory with temporary SQLAlchemy stubs.

    Verifies that the extracted heredoc SHA-256 matches EXPECTED_GUARD_SHA
    before executing any code, and always restores `sys.modules` in `finally`.
    """
    source = extract_real_guard_source(workflow_path)
    actual_sha = compute_sha256(source)
    if actual_sha != EXPECTED_GUARD_SHA:
        raise AssertionError(
            f"Guard heredoc SHA mismatch: actual={actual_sha}, expected={EXPECTED_GUARD_SHA}"
        )

    def _default_url_create(**kwargs: Any) -> dict[str, Any]:
        return {"url_kwargs": dict(kwargs)}

    def _default_create_engine(url: Any, **kwargs: Any) -> dict[str, Any]:
        return {"url": url, "engine_kwargs": dict(kwargs)}

    sqlalchemy_mod = types.ModuleType("sqlalchemy")
    sqlalchemy_engine_mod = types.ModuleType("sqlalchemy.engine")

    class _StubURL:
        create = staticmethod(fake_url_create or _default_url_create)

    class _StubEngine:
        pass

    sqlalchemy_engine_mod.URL = _StubURL
    sqlalchemy_engine_mod.Engine = _StubEngine
    sqlalchemy_mod.engine = sqlalchemy_engine_mod
    sqlalchemy_mod.create_engine = fake_create_engine or _default_create_engine
    sqlalchemy_mod.text = lambda sql: sql

    sentinel = object()
    saved_modules = {
        "sqlalchemy": sys.modules.get("sqlalchemy", sentinel),
        "sqlalchemy.engine": sys.modules.get("sqlalchemy.engine", sentinel),
    }

    sys.modules["sqlalchemy"] = sqlalchemy_mod
    sys.modules["sqlalchemy.engine"] = sqlalchemy_engine_mod
    try:
        mod = types.ModuleType(module_name)
        mod.__file__ = str(workflow_path)
        code = compile(source, str(workflow_path), "exec")
        exec(code, mod.__dict__)
        return mod
    finally:
        for name, previous in saved_modules.items():
            if previous is sentinel:
                sys.modules.pop(name, None)
            else:
                sys.modules[name] = previous


class FakeResult:
    """Minimal DB result stub supporting fetchone() and fetchall()."""

    def __init__(self, *, one: Any = None, many: list[Any] | None = None) -> None:
        self._one = one
        self._many = many if many is not None else []

    def fetchone(self) -> Any:
        return self._one

    def fetchall(self) -> list[Any]:
        return list(self._many)


class FakeConnection:
    """In-memory connection stub recording SQL queries and close calls."""

    def __init__(
        self,
        results: list[FakeResult],
        close_exc: Exception | None = None,
    ) -> None:
        self._results = list(results)
        self._close_exc = close_exc
        self.executed_sql: list[str] = []
        self.close_calls = 0

    def execute(self, statement: Any) -> FakeResult:
        self.executed_sql.append(str(statement))
        if not self._results:
            raise AssertionError("Unexpected extra SQL query executed by run_catalog_audit")
        return self._results.pop(0)

    def close(self) -> None:
        self.close_calls += 1
        if self._close_exc is not None:
            raise self._close_exc


class FakeEngine:
    """In-memory engine stub recording connect and dispose calls."""

    def __init__(
        self,
        conn: FakeConnection | None = None,
        connect_exc: Exception | None = None,
        dispose_exc: Exception | None = None,
    ) -> None:
        self._conn = conn
        self._connect_exc = connect_exc
        self._dispose_exc = dispose_exc
        self.connect_calls = 0
        self.dispose_calls = 0

    def connect(self) -> FakeConnection:
        self.connect_calls += 1
        if self._connect_exc is not None:
            raise self._connect_exc
        if self._conn is None:
            raise AssertionError("FakeEngine has no FakeConnection configured")
        return self._conn

    def dispose(self) -> None:
        self.dispose_calls += 1
        if self._dispose_exc is not None:
            raise self._dispose_exc
