import pytest
from fastapi.testclient import TestClient

from app import api as api_module
from app.ai import AiError
from app.config import Settings
from app.main import create_app
from tests.conftest import make_settings

PDF = b"%PDF-1.4\n%test\n"


def fake_questions(seed: str = ""):
    questions = []
    for i in range(14):
        questions.append(
            {
                "typ": "choice",
                "text": f"{seed}Otázka {i + 1}?",
                "moznosti": ["A", "B", "C", "D"],
                "spravna": 0,
                "vzorova_odpoved": None,
                "vysvetleni": "Vysvětlení",
                "zdroj": "Vzorová citace z textu",
            }
        )
    for i in range(6):
        questions.append(
            {
                "typ": "open",
                "text": f"{seed}Otevřená {i + 1}?",
                "moznosti": None,
                "spravna": None,
                "vzorova_odpoved": "Vzor",
                "vysvetleni": "Vysvětlení",
                "zdroj": "Vzorová citace z textu",
            }
        )
    return questions, "openai/gpt-oss-120b"


@pytest.fixture
def prepared(app):
    c = TestClient(app)
    c.post("/api/register", json={"username": "karel", "password": "heslo123"})
    okruh = c.post("/api/okruhy", json={"nazev": "ICT"}).json()
    oid = c.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "Sítě"}).json()["id"]
    return c, oid


def upload(c, oid):
    r = c.put(f"/api/otazky/{oid}/pdf", files={"file": ("a.pdf", PDF, "application/pdf")})
    assert r.status_code == 200


def test_kviz_only_for_ai_accounts(app):
    c = TestClient(app)
    c.post("/api/register", json={"username": "anna", "password": "heslo123"})
    assert c.get("/api/me").json()["ai"] is False
    okruh = c.post("/api/okruhy", json={"nazev": "X"}).json()
    oid = c.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "Y"}).json()["id"]
    upload(c, oid)
    assert c.post(f"/api/otazky/{oid}/kviz").status_code == 403


def test_kviz_needs_pdf(prepared):
    c, oid = prepared
    assert c.post(f"/api/otazky/{oid}/kviz").status_code == 409


def test_kviz_generate_regenerate_delete(prepared, monkeypatch):
    c, oid = prepared
    upload(c, oid)
    monkeypatch.setattr(api_module, "extract_pdf_text", lambda data: "text")
    monkeypatch.setattr(api_module, "generate_questions", lambda text, settings: fake_questions())

    created = c.post(f"/api/otazky/{oid}/kviz")
    assert created.status_code == 202
    quiz = c.get(f"/api/otazky/{oid}/kviz").json()
    assert quiz["stav"] == "ready"
    assert len(quiz["otazky"]) == 20
    assert sum(1 for q in quiz["otazky"] if q["typ"] == "choice") == 14
    assert sum(1 for q in quiz["otazky"] if q["typ"] == "open") == 6
    assert quiz["otazky"][0]["moznosti"] == ["A", "B", "C", "D"]
    assert quiz["otazky"][0]["zdroj"] == "Vzorová citace z textu"

    monkeypatch.setattr(api_module, "generate_questions", lambda text, settings: fake_questions("Nová "))
    assert c.post(f"/api/otazky/{oid}/kviz").status_code == 202
    quiz = c.get(f"/api/otazky/{oid}/kviz").json()
    assert len(quiz["otazky"]) == 20
    assert quiz["otazky"][0]["text"].startswith("Nová ")

    assert c.delete(f"/api/otazky/{oid}/kviz").status_code == 200
    assert c.get(f"/api/otazky/{oid}/kviz").status_code == 404


def test_kviz_error_state(prepared, monkeypatch):
    c, oid = prepared
    upload(c, oid)
    monkeypatch.setattr(api_module, "extract_pdf_text", lambda data: "text")

    def fail(text, settings):
        raise AiError("AI je na limitu.")

    monkeypatch.setattr(api_module, "generate_questions", fail)
    c.post(f"/api/otazky/{oid}/kviz")
    quiz = c.get(f"/api/otazky/{oid}/kviz").json()
    assert quiz["stav"] == "error"
    assert "limitu" in quiz["chyba"]
    assert quiz["otazky"] == []


def test_daily_limit(tmp_path, monkeypatch):
    base = make_settings(tmp_path)
    settings = Settings(
        database_url=base.database_url,
        secret_key=base.secret_key,
        r2_bucket=None,
        r2_endpoint=None,
        r2_access_key_id=None,
        r2_secret_access_key=None,
        local_pdf_dir=base.local_pdf_dir,
        frontend_dir=None,
        ai_daily_limit=1,
    )
    c = TestClient(create_app(settings))
    c.post("/api/register", json={"username": "karel", "password": "heslo123"})
    okruh = c.post("/api/okruhy", json={"nazev": "X"}).json()
    oid = c.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "Y"}).json()["id"]
    upload(c, oid)
    monkeypatch.setattr(api_module, "extract_pdf_text", lambda data: "text")
    monkeypatch.setattr(api_module, "generate_questions", lambda text, settings: fake_questions())
    assert c.post(f"/api/otazky/{oid}/kviz").status_code == 202
    second = c.post(f"/api/otazky/{oid}/kviz")
    assert second.status_code == 429
    assert "limit" in second.json()["detail"].lower()


def test_kviz_progress_save_resume_and_clear(prepared, monkeypatch):
    c, oid = prepared
    upload(c, oid)
    assert c.put(f"/api/otazky/{oid}/kviz/prubeh", json={"index": 0}).status_code == 409

    monkeypatch.setattr(api_module, "extract_pdf_text", lambda data: "text")
    monkeypatch.setattr(api_module, "generate_questions", lambda text, settings: fake_questions())
    c.post(f"/api/otazky/{oid}/kviz")

    state = {
        "index": 3,
        "selected": 1,
        "revealed": True,
        "open_text": "",
        "results": [True, False, True],
    }
    assert c.put(f"/api/otazky/{oid}/kviz/prubeh", json=state).status_code == 200
    quiz = c.get(f"/api/otazky/{oid}/kviz").json()
    assert quiz["prubeh"] == state

    assert c.put(f"/api/otazky/{oid}/kviz/prubeh", json={**state, "index": 99}).status_code == 400

    assert c.delete(f"/api/otazky/{oid}/kviz/prubeh").status_code == 200
    assert c.get(f"/api/otazky/{oid}/kviz").json()["prubeh"] is None

    # regenerace kvízu rozdělaný postup smaže
    c.put(f"/api/otazky/{oid}/kviz/prubeh", json=state)
    c.post(f"/api/otazky/{oid}/kviz")
    assert c.get(f"/api/otazky/{oid}/kviz").json()["prubeh"] is None


def test_list_kvizy(prepared, monkeypatch):
    c, oid = prepared
    assert c.get("/api/kvizy").json() == []
    upload(c, oid)
    monkeypatch.setattr(api_module, "extract_pdf_text", lambda data: "text")
    monkeypatch.setattr(api_module, "generate_questions", lambda text, settings: fake_questions())
    c.post(f"/api/otazky/{oid}/kviz")

    items = c.get("/api/kvizy").json()
    assert len(items) == 1
    assert items[0]["otazka_id"] == oid
    assert items[0]["otazka_nazev"] == "Sítě"
    assert items[0]["okruh_nazev"] == "ICT"
    assert items[0]["pocet_otazek"] == 20
    assert items[0]["prubeh"] is None

    state = {"index": 4, "selected": None, "revealed": False, "open_text": "", "results": [True, False, True, True]}
    c.put(f"/api/otazky/{oid}/kviz/prubeh", json=state)
    assert c.get("/api/kvizy").json()[0]["prubeh"] == state

    c.delete(f"/api/otazky/{oid}/kviz")
    assert c.get("/api/kvizy").json() == []


def test_kviz_trash_restore_and_permanent_delete(prepared, monkeypatch):
    c, oid = prepared
    upload(c, oid)
    monkeypatch.setattr(api_module, "extract_pdf_text", lambda data: "text")
    monkeypatch.setattr(api_module, "generate_questions", lambda text, settings: fake_questions())
    c.post(f"/api/otazky/{oid}/kviz")
    kviz_id = c.get(f"/api/otazky/{oid}/kviz").json()["id"]

    assert c.delete(f"/api/otazky/{oid}/kviz").status_code == 200
    assert c.get(f"/api/otazky/{oid}/kviz").status_code == 404
    assert c.get("/api/kvizy").json() == []

    kos = c.get("/api/kos").json()
    assert len(kos) == 1
    assert (kos[0]["typ"], kos[0]["id"], kos[0]["nazev"], kos[0]["okruh_nazev"]) == (
        "kviz",
        kviz_id,
        "Sítě",
        "ICT",
    )
    assert kos[0]["zbyva_sekund"] > 0

    assert c.post(f"/api/kos/kviz/{kviz_id}/obnovit").status_code == 200
    assert c.get("/api/kos").json() == []
    assert c.get(f"/api/otazky/{oid}/kviz").json()["stav"] == "ready"
    assert len(c.get("/api/kvizy").json()) == 1

    # znovu do koše a tentokrát natrvalo
    c.delete(f"/api/otazky/{oid}/kviz")
    assert c.delete(f"/api/kos/kviz/{kviz_id}").status_code == 200
    assert c.get("/api/kos").json() == []
    assert c.get(f"/api/otazky/{oid}/kviz").status_code == 404

    # po trvalém smazání jde kvíz znovu vygenerovat
    monkeypatch.setattr(api_module, "generate_questions", lambda text, settings: fake_questions("Nový "))
    assert c.post(f"/api/otazky/{oid}/kviz").status_code == 202
    assert c.get(f"/api/otazky/{oid}/kviz").json()["stav"] == "ready"


def test_generate_again_restores_trashed_kviz(prepared, monkeypatch):
    c, oid = prepared
    upload(c, oid)
    monkeypatch.setattr(api_module, "extract_pdf_text", lambda data: "text")
    monkeypatch.setattr(api_module, "generate_questions", lambda text, settings: fake_questions())
    c.post(f"/api/otazky/{oid}/kviz")
    c.delete(f"/api/otazky/{oid}/kviz")
    assert len(c.get("/api/kos").json()) == 1

    assert c.post(f"/api/otazky/{oid}/kviz").status_code == 202
    assert c.get("/api/kos").json() == []
    quiz = c.get(f"/api/otazky/{oid}/kviz").json()
    assert quiz["stav"] == "ready"
    assert quiz["prubeh"] is None


def test_ai_limit_endpoint(prepared, monkeypatch):
    c, oid = prepared
    before = c.get("/api/ai-vyuziti").json()
    assert before["limit"] == 20
    assert before["vyuzito"] == 0
    assert before["zbyva"] == 20
    assert before["ai"] is True
    assert before["reset_utc"]

    upload(c, oid)
    monkeypatch.setattr(api_module, "extract_pdf_text", lambda data: "text")
    monkeypatch.setattr(api_module, "generate_questions", lambda text, settings: fake_questions())
    c.post(f"/api/otazky/{oid}/kviz")
    after = c.get("/api/ai-vyuziti").json()
    assert after["vyuzito"] == 1
    assert after["zbyva"] == 19


def test_ai_limit_endpoint_for_non_ai_account(app):
    c = TestClient(app)
    c.post("/api/register", json={"username": "anna", "password": "heslo123"})
    data = c.get("/api/ai-vyuziti").json()
    assert data["ai"] is False
    assert data["zbyva"] == data["limit"]
