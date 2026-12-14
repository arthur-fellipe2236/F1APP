import hmac
import os

from flask import Blueprint, jsonify, request
from sqlalchemy import text

from app.extensions import db


bp = Blueprint("db_identity", __name__)

_IDENTITY_SQL = text(
    """
    SELECT
        current_user AS current_user,
        session_user AS session_user,
        current_database() AS current_database,
        current_setting('row_security') AS row_security
    """
)


@bp.post("/diagnostics/db-identity")
def database_identity_diagnostic():
    """Return the PostgreSQL identity for the configured runtime connection."""
    expected_token = os.environ.get("DB_IDENTITY_DIAGNOSTIC_SECRET", "")
    supplied_token = request.headers.get("X-DB-Identity-Diagnostic-Token", "")

    if not expected_token:
        return jsonify({"error": "diagnostic_unavailable"}), 503

    if not supplied_token or not hmac.compare_digest(
        supplied_token.encode("utf-8"), expected_token.encode("utf-8")
    ):
        return jsonify({"error": "unauthorized"}), 401

    try:
        with db.engine.connect() as connection:
            with connection.begin():
                connection.execute(text("SET TRANSACTION READ ONLY"))
                row = connection.execute(_IDENTITY_SQL).mappings().one()
                identity = {
                    "current_user": row["current_user"],
                    "session_user": row["session_user"],
                    "current_database": row["current_database"],
                    "row_security": row["row_security"],
                }
    except Exception:
        return jsonify({"error": "diagnostic_query_failed"}), 503

    response = jsonify({"status": "ok", "identity": identity})
    response.headers["Cache-Control"] = "no-store"
    response.headers["Pragma"] = "no-cache"
    return response
