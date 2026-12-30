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
    _ensure_columns(engine)
    return sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def _ensure_columns(engine) -> None:
    """Lehká migrace bez Alembicu: doplní chybějící sloupce do existujících tabulek."""
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())

    def has_column(table: str, column: str) -> bool:
        if table not in tables:
            return True
        return column in {c["name"] for c in inspector.get_columns(table)}

    additions = [
        ("okruh", "smazano", "TIMESTAMP WITH TIME ZONE" if engine.dialect.name == "postgresql" else "DATETIME"),
        ("otazka", "smazano", "TIMESTAMP WITH TIME ZONE" if engine.dialect.name == "postgresql" else "DATETIME"),
        ("kviz", "prubeh", "JSON"),
        ("kviz", "smazano", "TIMESTAMP WITH TIME ZONE" if engine.dialect.name == "postgresql" else "DATETIME"),
        ("kviz_otazka", "zdroj", "VARCHAR(1000)"),
    ]
    for table, column, column_type in additions:
        if has_column(table, column):
            continue
        with engine.begin() as conn:
            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {column_type} NULL"))
