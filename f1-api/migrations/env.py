import logging
from logging.config import fileConfig

from flask import current_app
from sqlalchemy import text

from alembic import context

# this is the Alembic Config object, which provides
# access to the values within the .ini file in use.
config = context.config

# Interpret the config file for Python logging.
# This line sets up loggers basically.
fileConfig(config.config_file_name)
logger = logging.getLogger('alembic.env')


def get_engine():
    try:
        # this works with Flask-SQLAlchemy<3 and Alchemical
        return current_app.extensions['migrate'].db.get_engine()
    except (TypeError, AttributeError):
        # this works with Flask-SQLAlchemy>=3
        return current_app.extensions['migrate'].db.engine


def get_engine_url():
    try:
        return get_engine().url.render_as_string(hide_password=False).replace(
            '%', '%%')
    except AttributeError:
        return str(get_engine().url).replace('%', '%%')


# add your model's MetaData object here
# for 'autogenerate' support
# from myapp import mymodel
# target_metadata = mymodel.Base.metadata
config.set_main_option('sqlalchemy.url', get_engine_url())
target_db = current_app.extensions['migrate'].db

# other values from the config, defined by the needs of env.py,
# can be acquired:
# my_important_option = config.get_main_option("my_important_option")
# ... etc.


def get_metadata():
    if hasattr(target_db, 'metadatas'):
        return target_db.metadatas[None]
    return target_db.metadata


def run_migrations_offline():
    """Run migrations in 'offline' mode.

    This configures the context with just a URL
    and not an Engine, though an Engine is acceptable
    here as well.  By skipping the Engine creation
    we don't even need a DBAPI to be available.

    Calls to context.execute() here emit the given string to the
    script output.

    """
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url, target_metadata=get_metadata(), literal_binds=True
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online():
    """Run migrations in 'online' mode.

    In this scenario we need to create an Engine
    and associate a connection with the context.

    """

    # this callback is used to prevent an auto-migration from being generated
    # when there are no changes to the schema
    # reference: http://alembic.zzzcomputing.com/en/latest/cookbook.html
    def process_revision_directives(context, revision, directives):
        if getattr(config.cmd_opts, 'autogenerate', False):
            script = directives[0]
            if script.upgrade_ops.is_empty():
                directives[:] = []
                logger.info('No changes in schema detected.')

    conf_args = current_app.extensions['migrate'].configure_args
    if conf_args.get("process_revision_directives") is None:
        conf_args["process_revision_directives"] = process_revision_directives

    connectable = get_engine()

    with connectable.connect() as connection:
        # SEC40-F-06: Validação de Identidade e Privilégios na Conexão Efetiva do Alembic
        auth_sql = text("""
            SELECT
                current_database(),
                session_user,
                current_user,
                r.rolbypassrls
            FROM pg_roles r
            WHERE r.rolname = current_user;
        """)
        try:
            auth_result = connection.execute(auth_sql).fetchone()
        except Exception as exc:
            raise RuntimeError(f"ERR_ALEMBIC_AUTH_LOOKUP: Falha ao executar consulta de identidade na conexão do Alembic: {exc}") from exc

        if not auth_result or len(auth_result) < 4:
            raise RuntimeError("ERR_ALEMBIC_AUTH_INCOMPLETE: Consulta de identidade retornou resultado incompleto ou vazio.")

        curr_db, sess_user, curr_user, is_bypass = auth_result

        # Normalização e validação contra None, vazios ou espaços em branco
        if not curr_db or not isinstance(curr_db, str) or not curr_db.strip():
            raise RuntimeError("ERR_ALEMBIC_AUTH_DB_EMPTY: current_database() nulo, vazio ou inválido.")
        if not sess_user or not isinstance(sess_user, str) or not sess_user.strip():
            raise RuntimeError("ERR_ALEMBIC_AUTH_SESSION_USER_EMPTY: session_user nulo, vazio ou inválido.")
        if not curr_user or not isinstance(curr_user, str) or not curr_user.strip():
            raise RuntimeError("ERR_ALEMBIC_AUTH_USER_EMPTY: current_user nulo, vazio ou inválido.")

        curr_db = curr_db.strip()
        sess_user = sess_user.strip()
        curr_user = curr_user.strip()

        if curr_db != "postgres":
            raise RuntimeError(f"ERR_ALEMBIC_AUTH_DB: current_database()='{curr_db}', esperado 'postgres'.")
        if curr_user != "postgres":
            raise RuntimeError(f"ERR_ALEMBIC_AUTH_USER: current_user='{curr_user}', esperado 'postgres'.")
        if is_bypass is not True:
            raise RuntimeError(f"ERR_ALEMBIC_AUTH_BYPASS: current_user não possui rolbypassrls=True (obtido: {is_bypass}).")

        allowed_session_users = {"postgres", "postgres.ropnzcaeyveakxlvnimo"}
        if sess_user not in allowed_session_users:
            raise RuntimeError(f"ERR_ALEMBIC_AUTH_SESSION_USER: session_user='{sess_user}' não autorizado. Whitelist permitida: {allowed_session_users}")

        # Encerramento seguro da transação implícita de leitura antes do início da transação do Alembic
        try:
            connection.rollback()
        except Exception as exc:
            raise RuntimeError(f"ERR_ALEMBIC_AUTH_ROLLBACK: Falha ao executar rollback na conexão após validação de identidade: {exc}") from exc

        logger.info(f"SEC40-F-06: Identidade validada na conexão física do Alembic (db='{curr_db}', session_user='{sess_user}', current_user='{curr_user}', rolbypassrls={is_bypass}).")

        context.configure(
            connection=connection,
            target_metadata=get_metadata(),
            **conf_args
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
