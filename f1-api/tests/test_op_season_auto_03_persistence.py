"""Testes de persistência e migration para OP-SEASON-AUTO.03 (Fase 2)."""

import importlib.util
from datetime import datetime, timezone
from pathlib import Path

import pytest
import sqlalchemy as sa
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
from sqlalchemy import event, inspect
from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.models import (
    SeasonRosterPublication,
    SeasonRosterSnapshot,
    SeasonSyncState,
)


def _enable_sqlite_fk():
    @event.listens_for(db.engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return _set_sqlite_pragma


def _cleanup_tables():
    SeasonRosterPublication.query.delete()
    SeasonSyncState.query.delete()
    SeasonRosterSnapshot.query.delete()
    db.session.commit()


def test_models_registered_and_persisted(app):
    """Criação e persistência dos três modelos registrados em app.models."""
    with app.app_context():
        _cleanup_tables()

        snap = SeasonRosterSnapshot(
            series="f2",
            season=2027,
            version=1,
            source="official-f2",
            source_url="https://www.fiaformula2.com/Teams-and-Drivers",
            payload_json={"teams": [{"name": "Invicta Racing"}], "drivers": [{"name": "Driver A"}]},
            content_hash="a" * 64,
            validation_status="valid",
            status="published",
            drivers_count=1,
            teams_count=1,
        )
        db.session.add(snap)
        db.session.flush()

        pub = SeasonRosterPublication(
            series="f2",
            season=2027,
            snapshot_id=snap.id,
            is_active=True,
            published_by="cron",
            publication_notes="Initial 2027 official publish",
        )
        state = SeasonSyncState(
            series="f2",
            season=2027,
            sync_status="synced",
            active_source="official-f2",
            last_attempted_at=datetime.now(timezone.utc),
            last_succeeded_at=datetime.now(timezone.utc),
            consecutive_failures=0,
            latest_snapshot_id=snap.id,
            published_snapshot_id=snap.id,
        )
        db.session.add_all([pub, state])
        db.session.commit()

        assert snap.to_dict()["series"] == "f2"
        assert pub.to_dict()["snapshot_id"] == snap.id
        assert state.to_dict()["published_snapshot_id"] == snap.id
        assert pub.snapshot.id == snap.id
        assert len(snap.publications) == 1
        assert state.latest_snapshot.id == snap.id
        assert state.published_snapshot.id == snap.id

        _cleanup_tables()


def test_uniqueness_constraints_per_series_season_and_version(app):
    """Unicidade de SeasonSyncState, SeasonRosterSnapshot(version) e publicação ativa."""
    with app.app_context():
        _cleanup_tables()

        snap1 = SeasonRosterSnapshot(
            series="f3",
            season=2027,
            version=1,
            source="official-f3",
            payload_json={"teams": [], "drivers": []},
            content_hash="b" * 64,
        )
        snap2 = SeasonRosterSnapshot(
            series="f3",
            season=2027,
            version=2,
            source="official-f3",
            payload_json={"teams": [], "drivers": []},
            content_hash="c" * 64,
        )
        db.session.add_all([snap1, snap2])
        db.session.commit()

        # Versão duplicada na mesma série/temporada deve falhar
        dup_snap = SeasonRosterSnapshot(
            series="f3",
            season=2027,
            version=1,
            source="official-f3",
            payload_json={"teams": [], "drivers": []},
            content_hash="d" * 64,
        )
        db.session.add(dup_snap)
        with pytest.raises(IntegrityError):
            db.session.commit()
        db.session.rollback()

        # Sync state duplicado para mesma série/temporada deve falhar
        db.session.add(SeasonSyncState(series="f3", season=2027, sync_status="pending"))
        db.session.commit()
        db.session.add(SeasonSyncState(series="f3", season=2027, sync_status="synced"))
        with pytest.raises(IntegrityError):
            db.session.commit()
        db.session.rollback()

        # Duas publicações ativas simultâneas na mesma série/temporada devem falhar
        db.session.add(SeasonRosterPublication(series="f3", season=2027, snapshot_id=snap1.id, is_active=True))
        db.session.commit()
        db.session.add(SeasonRosterPublication(series="f3", season=2027, snapshot_id=snap2.id, is_active=True))
        with pytest.raises(IntegrityError):
            db.session.commit()
        db.session.rollback()

        _cleanup_tables()


def test_versioning_and_publication_history(app):
    """Permite múltiplas versões e histórico de publicações inativas + 1 ativa."""
    with app.app_context():
        _cleanup_tables()

        v1 = SeasonRosterSnapshot(
            series="f2",
            season=2027,
            version=1,
            source="official-f2",
            payload_json={"v": 1},
            content_hash="1" * 64,
            status="archived",
        )
        v2 = SeasonRosterSnapshot(
            series="f2",
            season=2027,
            version=2,
            source="official-f2",
            payload_json={"v": 2},
            content_hash="2" * 64,
            status="published",
        )
        db.session.add_all([v1, v2])
        db.session.flush()

        pub1 = SeasonRosterPublication(
            series="f2",
            season=2027,
            snapshot_id=v1.id,
            is_active=False,
            superseded_at=datetime.now(timezone.utc),
        )
        pub2 = SeasonRosterPublication(
            series="f2",
            season=2027,
            snapshot_id=v2.id,
            is_active=True,
        )
        db.session.add_all([pub1, pub2])
        db.session.commit()

        history = (
            SeasonRosterPublication.query.filter_by(series="f2", season=2027)
            .order_by(SeasonRosterPublication.id.asc())
            .all()
        )
        assert len(history) == 2
        assert history[0].is_active is False
        assert history[1].is_active is True
        assert history[1].snapshot.version == 2

        _cleanup_tables()


def test_foreign_key_protection_and_check_constraints(app):
    """Protege contra publicação órfã, exclusão de snapshot publicado e valores negativos."""
    with app.app_context():
        _cleanup_tables()
        listener = _enable_sqlite_fk()
        # Força nova conexão para aplicar PRAGMA foreign_keys=ON no SQLite
        db.session.remove()
        db.engine.dispose()

        try:
            # 1. Publicação referenciando snapshot inexistente deve falhar
            orphan_pub = SeasonRosterPublication(
                series="f2",
                season=2027,
                snapshot_id=9999999,
                is_active=True,
            )
            db.session.add(orphan_pub)
            with pytest.raises(IntegrityError):
                db.session.commit()
            db.session.rollback()

            # 2. Excluir snapshot referenciado por publicação deve falhar (ON DELETE RESTRICT)
            snap = SeasonRosterSnapshot(
                series="f2",
                season=2027,
                version=1,
                source="official-f2",
                payload_json={"v": 1},
                content_hash="e" * 64,
            )
            db.session.add(snap)
            db.session.flush()
            db.session.add(
                SeasonRosterPublication(series="f2", season=2027, snapshot_id=snap.id, is_active=True)
            )
            db.session.commit()

            db.session.delete(snap)
            with pytest.raises(IntegrityError):
                db.session.commit()
            db.session.rollback()

            # 3. CheckConstraints (version >= 1, counts >= 0, failures >= 0)
            bad_snap = SeasonRosterSnapshot(
                series="f2",
                season=2027,
                version=0,
                source="official-f2",
                payload_json={},
                content_hash="f" * 64,
            )
            db.session.add(bad_snap)
            with pytest.raises(IntegrityError):
                db.session.commit()
            db.session.rollback()

            bad_state = SeasonSyncState(
                series="f3",
                season=2027,
                sync_status="failed",
                consecutive_failures=-1,
            )
            db.session.add(bad_state)
            with pytest.raises(IntegrityError):
                db.session.commit()
            db.session.rollback()
        finally:
            event.remove(db.engine, "connect", listener)
            _cleanup_tables()


def test_indexes_present_in_schema(app):
    """Confirma criação dos índices esperados nas três tabelas."""
    with app.app_context():
        inspector = inspect(db.engine)
        snap_indexes = {idx["name"] for idx in inspector.get_indexes("season_roster_snapshots")}
        assert "ix_season_roster_snapshots_series_season_status" in snap_indexes
        assert "ix_season_roster_snapshots_series_season_hash" in snap_indexes

        pub_indexes = {idx["name"] for idx in inspector.get_indexes("season_roster_publications")}
        assert "uq_season_roster_active_publication" in pub_indexes
        assert "ix_season_roster_publications_series_season_published" in pub_indexes


def test_alembic_migration_chain_upgrade_and_downgrade():
    """Valida encadeamento após f5a1c9d3e820 e reversibilidade upgrade/downgrade."""
    mig_path = (
        Path(__file__).resolve().parents[1]
        / "migrations"
        / "versions"
        / "a7c4e1b9d203_add_season_roster_orchestration_tables.py"
    )
    spec = importlib.util.spec_from_file_location("mig_a7c4e1b9d203", mig_path)
    mod = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(mod)

    assert mod.revision == "a7c4e1b9d203"
    assert mod.down_revision == "f5a1c9d3e820"

    engine = sa.create_engine("sqlite:///:memory:")
    with engine.connect() as conn:
        ctx = MigrationContext.configure(conn)
        with Operations.context(ctx):
            mod.upgrade()

        inspector = inspect(conn)
        tables = set(inspector.get_table_names())
        assert {
            "season_roster_snapshots",
            "season_sync_states",
            "season_roster_publications",
        }.issubset(tables)

        with Operations.context(ctx):
            mod.downgrade()

        tables_after = set(inspect(conn).get_table_names())
        assert "season_roster_publications" not in tables_after
        assert "season_sync_states" not in tables_after
        assert "season_roster_snapshots" not in tables_after
