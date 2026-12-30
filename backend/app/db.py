from pathlib import Path

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker


class Base(DeclarativeBase):
    pass


def make_session_factory(database_url: str):
    connect_args = {}
    if database_url.startswith("sqlite"):
        connect_args["check_same_thread"] = False
        path = database_url.removeprefix("sqlite:///")
        if path and path != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(database_url, connect_args=connect_args)
    Base.metadata.create_all(engine)
    _ensure_trash_columns(engine)
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def _ensure_trash_columns(engine) -> None:
    """Doplní sloupec smazano do existujících tabulek (lehká migrace bez Alembicu)."""
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    for table in ("okruh", "otazka"):
        if table not in tables:
            continue
        columns = {c["name"] for c in inspector.get_columns(table)}
        if "smazano" in columns:
            continue
        column_type = (
            "TIMESTAMP WITH TIME ZONE" if engine.dialect.name == "postgresql" else "DATETIME"
        )
        with engine.begin() as conn:
            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN smazano {column_type} NULL"))
