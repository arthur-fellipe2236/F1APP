"""Testes de regressão para OP-F1APP-OP34: NullPool exclusivamente em runtime Serverless."""

from sqlalchemy.pool import NullPool, QueuePool

from app import create_app
from app.extensions import db


def _clear_serverless_env(monkeypatch):
    for key in ("VERCEL", "VERCEL_ENV", "AWS_LAMBDA_FUNCTION_NAME", "NOW_REGION", "F1_SERVERLESS"):
        monkeypatch.delenv(key, raising=False)


def test_serverless_postgresql_uses_nullpool(monkeypatch):
    """Em runtime Serverless/Vercel com PostgreSQL, o engine deve usar NullPool."""
    _clear_serverless_env(monkeypatch)
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("VERCEL_ENV", "production")
    monkeypatch.setenv("F1_SECRET_KEY", "op34-test-secret-key-strong-123456")

    pg_uri = "postgresql+psycopg2://user:pass@localhost:5432/postgres?sslmode=require"
    app = create_app({"SQLALCHEMY_DATABASE_URI": pg_uri})

    assert app.config.get("SQLALCHEMY_ENGINE_OPTIONS") == {"poolclass": NullPool}
    with app.app_context():
        assert isinstance(db.engine.pool, NullPool)


def test_f1_serverless_flag_uses_nullpool(monkeypatch):
    """F1_SERVERLESS=1 com PostgreSQL também ativa NullPool."""
    _clear_serverless_env(monkeypatch)
    monkeypatch.setenv("F1_SERVERLESS", "1")
    monkeypatch.setenv("F1_SECRET_KEY", "op34-test-secret-key-strong-123456")

    pg_uri = "postgresql+psycopg2://user:pass@localhost:5432/postgres?sslmode=require"
    app = create_app({"SQLALCHEMY_DATABASE_URI": pg_uri})

    assert app.config.get("SQLALCHEMY_ENGINE_OPTIONS") == {"poolclass": NullPool}
    with app.app_context():
        assert isinstance(db.engine.pool, NullPool)


def test_non_serverless_postgresql_preserves_queuepool(monkeypatch):
    """Fora de ambiente Serverless (local / GitHub Actions), o pooling padrão (QueuePool) é preservado."""
    _clear_serverless_env(monkeypatch)
    monkeypatch.setenv("F1_SECRET_KEY", "op34-test-secret-key-strong-123456")

    pg_uri = "postgresql+psycopg2://user:pass@localhost:5432/postgres?sslmode=require"
    app = create_app({"SQLALCHEMY_DATABASE_URI": pg_uri})

    assert app.config.get("SQLALCHEMY_ENGINE_OPTIONS") == {}
    with app.app_context():
        assert isinstance(db.engine.pool, QueuePool)
        assert not isinstance(db.engine.pool, NullPool)


def test_testing_mode_does_not_force_nullpool_even_with_vercel_env(monkeypatch):
    """Em TESTING=True com SQLite, o pooling de testes não é sobrescrito por NullPool."""
    _clear_serverless_env(monkeypatch)
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("F1_SECRET_KEY", "op34-test-secret-key-strong-123456")

    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
    })

    assert app.config.get("SQLALCHEMY_ENGINE_OPTIONS") == {}
    with app.app_context():
        assert not isinstance(db.engine.pool, NullPool)
