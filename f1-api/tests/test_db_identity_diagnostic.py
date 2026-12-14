import pytest

from app.extensions import db


class _FakeResult:
    def mappings(self):
        return self

    def one(self):
        return {
            "current_user": "service_role",
            "session_user": "service_role",
            "current_database": "postgres",
            "row_security": "on",
        }


class _FakeTransaction:
    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, traceback):
        return False


class _FakeConnection:
    def __init__(self):
        self.statements = []

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, traceback):
        return False

    def begin(self):
        return _FakeTransaction()

    def execute(self, statement):
        sql = str(statement).strip()
        self.statements.append(sql)
        if sql == "SET TRANSACTION READ ONLY":
            return None
        if sql.startswith("SELECT"):
            return _FakeResult()
        raise AssertionError(f"Unexpected SQL statement: {sql}")


def test_db_identity_diagnostic_is_unavailable_without_secret(app, monkeypatch):
    monkeypatch.delenv("DB_IDENTITY_DIAGNOSTIC_SECRET", raising=False)

    with app.app_context():
        engine = db.engine
        monkeypatch.setattr(
            engine,
            "connect",
            lambda: pytest.fail("Database connection must not be opened"),
        )

    response = app.test_client().post("/api/v1/diagnostics/db-identity")

    assert response.status_code == 503
    assert response.get_json() == {"error": "diagnostic_unavailable"}


def test_db_identity_diagnostic_rejects_invalid_secret(app, monkeypatch):
    monkeypatch.setenv("DB_IDENTITY_DIAGNOSTIC_SECRET", "expected-secret")

    with app.app_context():
        engine = db.engine
        monkeypatch.setattr(
            engine,
            "connect",
            lambda: pytest.fail("Database connection must not be opened"),
        )

    response = app.test_client().post(
        "/api/v1/diagnostics/db-identity",
        headers={"X-DB-Identity-Diagnostic-Token": "wrong-secret"},
    )

    assert response.status_code == 401
    assert response.get_json() == {"error": "unauthorized"}


def test_db_identity_diagnostic_runs_only_read_only_identity_query(app, monkeypatch):
    monkeypatch.setenv("DB_IDENTITY_DIAGNOSTIC_SECRET", "expected-secret")
    fake_connection = _FakeConnection()

    with app.app_context():
        engine = db.engine
        monkeypatch.setattr(engine, "connect", lambda: fake_connection)

    response = app.test_client().post(
        "/api/v1/diagnostics/db-identity",
        headers={"X-DB-Identity-Diagnostic-Token": "expected-secret"},
    )

    assert response.status_code == 200
    assert response.headers["Cache-Control"] == "no-store"
    assert response.get_json() == {
        "status": "ok",
        "identity": {
            "current_user": "service_role",
            "session_user": "service_role",
            "current_database": "postgres",
            "row_security": "on",
        },
    }
    assert fake_connection.statements[0] == "SET TRANSACTION READ ONLY"
    assert len(fake_connection.statements) == 2
    assert fake_connection.statements[1].startswith("SELECT")
    assert "current_user" in fake_connection.statements[1]
    assert "session_user" in fake_connection.statements[1]
    assert "current_database" in fake_connection.statements[1]
    assert "row_security" in fake_connection.statements[1]
