import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def make_settings(tmp_path) -> Settings:
    return Settings(
        database_url=f"sqlite:///{tmp_path}/test.db",
        secret_key="test",
        r2_bucket=None,
        r2_endpoint=None,
        r2_access_key_id=None,
        r2_secret_access_key=None,
        local_pdf_dir=str(tmp_path / "pdf"),
        frontend_dir=None,
    )


@pytest.fixture
def app(tmp_path):
    return create_app(make_settings(tmp_path))


@pytest.fixture
def client(app):
    with TestClient(app) as c:
        c.post("/api/register", json={"username": "karel", "password": "heslo123"})
        yield c


@pytest.fixture
def seeded(app):
    from app.models import Okruh, Otazka

    with app.state.session_factory() as db:
        okruh = Okruh(nazev="ICT1", poradi=1)
        okruh.otazky = [Otazka(nazev="Procesory", poradi=1), Otazka(nazev="Ethernet", poradi=2)]
        db.add(okruh)
        db.commit()
    return app
