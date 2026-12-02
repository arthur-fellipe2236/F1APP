"""OP-DROPBOX-16 — Testes unitários isolados dedicados ao SEC40-G03.

Extrai e exercita diretamente o helper real `_run_with_ephemeral_guard`
presente nos dois steps (`Preflight` e `Post-validation`) de
`.github/workflows/db-upgrade.yml`, validando:
- equivalência idêntica entre os dois steps;
- remoção garantida de `sys.modules` em sucesso e em todos os caminhos de falha;
- preservação de módulo preexistente com nome-base `db_migration_guard`;
- preservação de entrada em `sys.modules` caso substituída externamente;
- `sys.path` inalterado;
- ausência de geração de `.pyc` sob `-B`.
"""

from __future__ import annotations

import ast
import hashlib
import importlib.util
import os
import sys
import tempfile
import types
import unittest
import uuid
from pathlib import Path


WORKFLOW_PATH = Path(__file__).resolve().parents[2] / ".github" / "workflows" / "db-upgrade.yml"
EXPECTED_GUARD_SHA = "a37d61136c6781afc4e374782ee576fd1cc979425b95513d4981e9136028e351"


def _extract_step_python_blocks(workflow_path: Path) -> dict[str, tuple[str, str]]:
    raw = workflow_path.read_text(encoding="utf-8")
    lines = raw.splitlines()
    blocks: dict[str, tuple[str, str]] = {}
    current_step: str | None = None
    i = 0
    while i < len(lines):
        line = lines[i]
        if "- name: Preflight" in line:
            current_step = "Preflight"
        elif "- name: Post-validation" in line:
            current_step = "Post-validation"
        elif line.strip().startswith("- name:"):
            current_step = None

        if current_step and "python" in line and "<< 'EOF'" in line:
            cmd_line = line.strip()
            start = i + 1
            j = start
            while j < len(lines) and lines[j].strip() != "EOF":
                j += 1
            dedented = "\n".join(
                ln[10:] if ln.startswith("          ") else ln
                for ln in lines[start:j]
            ) + "\n"
            blocks[current_step] = (cmd_line, dedented)
            i = j
        i += 1
    return blocks


def _extract_helper_source(script_source: str) -> str:
    tree = ast.parse(script_source)
    for node in tree.body:
        if isinstance(node, ast.FunctionDef) and node.name == "_run_with_ephemeral_guard":
            seg = ast.get_source_segment(script_source, node)
            if seg is None:
                raise AssertionError("Falha ao extrair segmento fonte de _run_with_ephemeral_guard.")
            return seg
    raise AssertionError("Função _run_with_ephemeral_guard não encontrada no script do step.")


def _compile_real_helper(helper_source: str):
    ns = {
        "importlib": importlib,
        "os": os,
        "sys": sys,
        "uuid": uuid,
    }
    exec(compile(helper_source, str(WORKFLOW_PATH), "exec"), ns)
    return ns["_run_with_ephemeral_guard"]


def _extract_guard_sha(workflow_path: Path) -> str:
    lines = workflow_path.read_text(encoding="utf-8").splitlines()
    start_idx = None
    end_idx = None
    for idx, line in enumerate(lines):
        if "cat << 'EOF' > \"$TARGET_DIR/db_migration_guard.py\"" in line:
            start_idx = idx + 1
        elif start_idx is not None and line.strip() == "EOF":
            end_idx = idx
            break
    if start_idx is None or end_idx is None:
        raise AssertionError("Heredoc do Guard não encontrado.")
    dedented = [ln[10:] if ln.startswith("          ") else ln for ln in lines[start_idx:end_idx]]
    return hashlib.sha256(("\n".join(dedented) + "\n").encode("utf-8")).hexdigest()


class TestSec40G03ModuleCleanup(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.blocks = _extract_step_python_blocks(WORKFLOW_PATH)
        cls.preflight_cmd, cls.preflight_src = cls.blocks["Preflight"]
        cls.postval_cmd, cls.postval_src = cls.blocks["Post-validation"]
        cls.preflight_helper_src = _extract_helper_source(cls.preflight_src)
        cls.postval_helper_src = _extract_helper_source(cls.postval_src)
        cls.run_with_ephemeral_guard = staticmethod(_compile_real_helper(cls.preflight_helper_src))

    def _ephemeral_keys(self) -> list[str]:
        return [k for k in sys.modules if k.startswith("_ephemeral_db_migration_guard_")]

    def test_01_both_steps_use_identical_pattern_and_guard_sha_is_preserved(self) -> None:
        self.assertEqual(self.preflight_cmd, "python -B - << 'EOF'")
        self.assertEqual(self.postval_cmd, "python -B - << 'EOF'")
        self.assertEqual(self.preflight_helper_src, self.postval_helper_src)
        for src in (self.preflight_src, self.postval_src):
            self.assertNotIn("sys.path.insert", src)
            self.assertNotIn("from db_migration_guard import", src)
            self.assertIn("importlib.util.spec_from_file_location", src)
            self.assertIn("if sys.modules.get(mod_name) is mod:", src)
        self.assertEqual(_extract_guard_sha(WORKFLOW_PATH), EXPECTED_GUARD_SHA)

    def test_02_nominal_load_and_cleanup_removes_module_and_preserves_sys_path(self) -> None:
        path_before = list(sys.path)
        observed_in_callback: list[str] = []
        with tempfile.TemporaryDirectory() as tmp:
            guard_file = Path(tmp) / "db_migration_guard.py"
            guard_file.write_text(
                "def build_validated_sqlalchemy_engine(u): return ('eng', {'mode': 'ok'})\n"
                "def run_catalog_audit(e, **kw): return 'audited'\n",
                encoding="utf-8",
            )

            def cb(build_fn, audit_fn):
                observed_in_callback.extend(self._ephemeral_keys())
                eng, meta = build_fn("uri")
                return audit_fn(eng), meta["mode"]

            res = self.run_with_ephemeral_guard(str(guard_file), cb)
            self.assertEqual(res, ("audited", "ok"))
            self.assertEqual(len(observed_in_callback), 1)
            self.assertEqual(self._ephemeral_keys(), [])
            self.assertEqual(sys.path, path_before)
            if sys.dont_write_bytecode:
                self.assertEqual(list(Path(tmp).rglob("*.pyc")), [])

    def test_03_missing_file_raises_and_leaves_no_residue(self) -> None:
        path_before = list(sys.path)
        with tempfile.TemporaryDirectory() as tmp:
            missing = Path(tmp) / "does_not_exist.py"
            with self.assertRaises(FileNotFoundError):
                self.run_with_ephemeral_guard(str(missing), lambda b, a: None)
        self.assertEqual(self._ephemeral_keys(), [])
        self.assertEqual(sys.path, path_before)

    def test_04_syntax_error_raises_and_leaves_no_residue(self) -> None:
        path_before = list(sys.path)
        with tempfile.TemporaryDirectory() as tmp:
            bad = Path(tmp) / "db_migration_guard.py"
            bad.write_text("def broken(:\n    pass\n", encoding="utf-8")
            with self.assertRaises(SyntaxError):
                self.run_with_ephemeral_guard(str(bad), lambda b, a: None)
        self.assertEqual(self._ephemeral_keys(), [])
        self.assertEqual(sys.path, path_before)

    def test_05_exec_module_exception_raises_and_removes_module(self) -> None:
        path_before = list(sys.path)
        with tempfile.TemporaryDirectory() as tmp:
            boom = Path(tmp) / "db_migration_guard.py"
            boom.write_text("raise RuntimeError('module init boom')\n", encoding="utf-8")
            with self.assertRaisesRegex(RuntimeError, "module init boom"):
                self.run_with_ephemeral_guard(str(boom), lambda b, a: None)
        self.assertEqual(self._ephemeral_keys(), [])
        self.assertEqual(sys.path, path_before)

    def test_06_missing_symbol_raises_and_removes_module(self) -> None:
        path_before = list(sys.path)
        with tempfile.TemporaryDirectory() as tmp:
            incomplete = Path(tmp) / "db_migration_guard.py"
            incomplete.write_text("def build_validated_sqlalchemy_engine(u): return None\n", encoding="utf-8")
            with self.assertRaises(AttributeError):
                self.run_with_ephemeral_guard(str(incomplete), lambda b, a: None)
        self.assertEqual(self._ephemeral_keys(), [])
        self.assertEqual(sys.path, path_before)

    def test_07_audit_failure_preserves_exception_and_removes_module(self) -> None:
        path_before = list(sys.path)
        with tempfile.TemporaryDirectory() as tmp:
            guard_file = Path(tmp) / "db_migration_guard.py"
            guard_file.write_text(
                "def build_validated_sqlalchemy_engine(u): return ('eng', {'mode': 'ok'})\n"
                "def run_catalog_audit(e, **kw): raise RuntimeError('audit boom')\n",
                encoding="utf-8",
            )
            with self.assertRaisesRegex(RuntimeError, "audit boom"):
                self.run_with_ephemeral_guard(str(guard_file), lambda b, a: a("eng"))
        self.assertEqual(self._ephemeral_keys(), [])
        self.assertEqual(sys.path, path_before)

    def test_08_preexisting_db_migration_guard_module_is_preserved_by_identity(self) -> None:
        sentinel = types.ModuleType("db_migration_guard")
        had_prev = "db_migration_guard" in sys.modules
        prev_val = sys.modules.get("db_migration_guard")
        sys.modules["db_migration_guard"] = sentinel
        try:
            with tempfile.TemporaryDirectory() as tmp:
                guard_file = Path(tmp) / "db_migration_guard.py"
                guard_file.write_text(
                    "def build_validated_sqlalchemy_engine(u): return ('eng', {'mode': 'ok'})\n"
                    "def run_catalog_audit(e, **kw): return 'ok'\n",
                    encoding="utf-8",
                )
                self.run_with_ephemeral_guard(str(guard_file), lambda b, a: a("eng"))
            self.assertIs(sys.modules.get("db_migration_guard"), sentinel)
            self.assertEqual(self._ephemeral_keys(), [])
        finally:
            if had_prev:
                sys.modules["db_migration_guard"] = prev_val
            else:
                sys.modules.pop("db_migration_guard", None)

    def test_09_no_pyc_generated_when_running_with_dont_write_bytecode(self) -> None:
        self.assertTrue(sys.dont_write_bytecode, "Execute com python3 -B para validar ausencia de .pyc")
        with tempfile.TemporaryDirectory() as tmp:
            guard_file = Path(tmp) / "db_migration_guard.py"
            guard_file.write_text(
                "def build_validated_sqlalchemy_engine(u): return ('eng', {'mode': 'ok'})\n"
                "def run_catalog_audit(e, **kw): return 'ok'\n",
                encoding="utf-8",
            )
            self.run_with_ephemeral_guard(str(guard_file), lambda b, a: a("eng"))
            self.assertFalse((Path(tmp) / "__pycache__").exists())
            self.assertEqual(list(Path(tmp).rglob("*.pyc")), [])


if __name__ == "__main__":
    unittest.main()
