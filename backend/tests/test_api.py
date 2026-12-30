from fastapi.testclient import TestClient

PDF = b"%PDF-1.4\n%test\n"


def new_client(app):
    return TestClient(app)


def test_requires_login(client):
    client.cookies.clear()
    assert client.get("/api/okruhy").status_code == 401


def test_register_and_login(app):
    c = new_client(app)
    assert c.post("/api/register", json={"username": "anna", "password": "heslo123"}).status_code == 201
    c.cookies.clear()
    assert c.post("/api/login", json={"username": "anna", "password": "spatne"}).status_code == 401
    assert c.post("/api/login", json={"username": "anna", "password": "heslo123"}).status_code == 200
    assert c.get("/api/me").json() == {"username": "anna", "ai": False}


def test_duplicate_username(client):
    r = client.post("/api/register", json={"username": "KAREL", "password": "jineheslo"})
    assert r.status_code == 409


def test_new_account_gets_templates_copied(seeded):
    c = new_client(seeded)
    c.post("/api/register", json={"username": "nova", "password": "heslo123"})
    okruhy = c.get("/api/okruhy").json()
    assert [o["nazev"] for o in okruhy] == ["ICT1"]
    assert okruhy[0]["pocet"] == 2


def test_accounts_are_isolated(seeded):
    a = new_client(seeded)
    a.post("/api/register", json={"username": "aaa", "password": "heslo123"})
    okruh_a = a.get("/api/okruhy").json()[0]["id"]
    otazka_a = a.get(f"/api/okruhy/{okruh_a}/otazky").json()[0]["id"]
    a.put(f"/api/otazky/{otazka_a}/pdf", files={"file": ("a.pdf", PDF, "application/pdf")})

    b = new_client(seeded)
    b.post("/api/register", json={"username": "bbb", "password": "heslo123"})
    assert b.get(f"/api/okruhy/{okruh_a}/otazky").status_code == 404
    assert b.get(f"/api/otazky/{otazka_a}").status_code == 404
    assert b.get(f"/api/otazky/{otazka_a}/pdf").status_code == 404
    assert b.patch(f"/api/otazky/{otazka_a}", json={"umim": True}).status_code == 404
    assert a.get(f"/api/otazky/{otazka_a}").json()["ma_pdf"] is True


def test_okruh_and_otazka_flow(client):
    okruh = client.post("/api/okruhy", json={"nazev": "SQL"}).json()
    otazka = client.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "Joins"}).json()
    assert otazka["ma_pdf"] is False

    client.patch(f"/api/otazky/{otazka['id']}", json={"umim": True})
    client.patch(f"/api/otazky/{otazka['id']}", json={"problem": True})

    sql = next(o for o in client.get("/api/okruhy").json() if o["nazev"] == "SQL")
    assert sql["pocet"] == 1
    assert sql["umim"] == 1
    assert sql["problem"] == 1


def test_pdf_upload_replaces_old_file(client, tmp_path):
    okruh = client.post("/api/okruhy", json={"nazev": "ICT2"}).json()
    oid = client.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "SQL"}).json()["id"]

    assert client.get(f"/api/otazky/{oid}/pdf").status_code == 404

    client.put(f"/api/otazky/{oid}/pdf", files={"file": ("a.pdf", PDF, "application/pdf")})
    second = client.put(
        f"/api/otazky/{oid}/pdf", files={"file": ("b.pdf", PDF, "application/pdf")}
    ).json()

    assert second["ma_pdf"]
    assert second["pdf_nazev"] == "b.pdf"
    assert len(list((tmp_path / "pdf").rglob("*.pdf"))) == 1


def test_rejects_non_pdf(client):
    okruh = client.post("/api/okruhy", json={"nazev": "X"}).json()
    otazka = client.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "Y"}).json()
    response = client.put(
        f"/api/otazky/{otazka['id']}/pdf", files={"file": ("a.txt", b"text", "text/plain")}
    )
    assert response.status_code == 415


def test_delete_okruh_moves_to_trash_and_restore(client, tmp_path):
    okruh = client.post("/api/okruhy", json={"nazev": "Z"}).json()
    otazka = client.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "Q"}).json()
    client.put(f"/api/otazky/{otazka['id']}/pdf", files={"file": ("a.pdf", PDF, "application/pdf")})

    assert client.delete(f"/api/okruhy/{okruh['id']}").status_code == 200
    assert client.get("/api/okruhy").json() == []
    assert client.get(f"/api/otazky/{otazka['id']}").status_code == 404
    # PDF zůstává v úložišti, dokud položka není trvale smazána
    assert len(list((tmp_path / "pdf").rglob("*.pdf"))) == 1

    kos = client.get("/api/kos").json()
    assert len(kos) == 1
    assert kos[0]["typ"] == "okruh"
    assert kos[0]["nazev"] == "Z"
    assert kos[0]["pocet_otazek"] == 1
    assert kos[0]["zbyva_sekund"] > 0

    assert client.post(f"/api/kos/okruh/{okruh['id']}/obnovit").status_code == 200
    assert len(client.get("/api/okruhy").json()) == 1
    otazky = client.get(f"/api/okruhy/{okruh['id']}/otazky").json()
    assert [o["nazev"] for o in otazky] == ["Q"]
    assert otazky[0]["ma_pdf"] is True
    assert client.get("/api/kos").json() == []


def test_delete_otazka_trash_restore_and_permanent_delete(client, tmp_path):
    okruh = client.post("/api/okruhy", json={"nazev": "Z"}).json()
    q1 = client.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "První"}).json()
    q2 = client.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "Druhá"}).json()
    client.put(f"/api/otazky/{q1['id']}/pdf", files={"file": ("a.pdf", PDF, "application/pdf")})

    client.delete(f"/api/otazky/{q1['id']}")
    assert [o["nazev"] for o in client.get(f"/api/okruhy/{okruh['id']}/otazky").json()] == ["Druhá"]
    kos = client.get("/api/kos").json()
    assert [(i["typ"], i["nazev"], i["okruh_nazev"], i["ma_pdf"]) for i in kos] == [
        ("otazka", "První", "Z", True)
    ]

    client.post(f"/api/kos/otazka/{q1['id']}/obnovit")
    assert len(client.get(f"/api/okruhy/{okruh['id']}/otazky").json()) == 2

    client.delete(f"/api/otazky/{q1['id']}")
    assert client.delete(f"/api/kos/otazka/{q1['id']}").status_code == 200
    assert client.get("/api/kos").json() == []
    assert list((tmp_path / "pdf").rglob("*.pdf")) == []
    assert [o["nazev"] for o in client.get(f"/api/okruhy/{okruh['id']}/otazky").json()] == ["Druhá"]
    assert q2["id"] != q1["id"]


def test_trash_is_purged_after_24_hours(client, tmp_path):
    from datetime import datetime, timedelta, timezone

    from app.models import Okruh

    okruh = client.post("/api/okruhy", json={"nazev": "Starý"}).json()
    q = client.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "Q"}).json()
    client.put(f"/api/otazky/{q['id']}/pdf", files={"file": ("a.pdf", PDF, "application/pdf")})
    client.delete(f"/api/okruhy/{okruh['id']}")

    old = datetime.now(timezone.utc) - timedelta(hours=25)
    with client.app.state.session_factory() as db:
        row = db.get(Okruh, okruh["id"])
        row.smazano = old
        db.commit()

    # jakýkoliv přihlášený požadavek spustí úklid
    assert client.get("/api/kos").json() == []
    assert list((tmp_path / "pdf").rglob("*.pdf")) == []
    with client.app.state.session_factory() as db:
        assert db.get(Okruh, okruh["id"]) is None


def test_empty_trash_deletes_everything(client, tmp_path):
    okruh = client.post("/api/okruhy", json={"nazev": "K"}).json()
    q = client.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "Q"}).json()
    client.put(f"/api/otazky/{q['id']}/pdf", files={"file": ("a.pdf", PDF, "application/pdf")})
    okruh2 = client.post("/api/okruhy", json={"nazev": "Jiný"}).json()
    q2 = client.post(f"/api/okruhy/{okruh2['id']}/otazky", json={"nazev": "Q2"}).json()
    client.delete(f"/api/otazky/{q2['id']}")
    client.delete(f"/api/okruhy/{okruh2['id']}")
    client.delete(f"/api/okruhy/{okruh['id']}")
    assert len(client.get("/api/kos").json()) == 2  # okruh K + okruh Jiný (otázka je uvnitř)
    assert client.delete("/api/kos").status_code == 200
    assert client.get("/api/kos").json() == []
    assert list((tmp_path / "pdf").rglob("*.pdf")) == []


def test_filter_lists_across_okruhy(client):
    a = client.post("/api/okruhy", json={"nazev": "A"}).json()
    b = client.post("/api/okruhy", json={"nazev": "B"}).json()
    q1 = client.post(f"/api/okruhy/{a['id']}/otazky", json={"nazev": "První"}).json()
    q2 = client.post(f"/api/okruhy/{a['id']}/otazky", json={"nazev": "Druhá"}).json()
    q3 = client.post(f"/api/okruhy/{b['id']}/otazky", json={"nazev": "Třetí"}).json()
    client.patch(f"/api/otazky/{q1['id']}", json={"umim": True, "problem": True})
    client.patch(f"/api/otazky/{q2['id']}", json={"umim": True})

    problem = client.get("/api/otazky?filtr=problem").json()
    assert [o["nazev"] for o in problem] == ["První"]
    assert problem[0]["okruh_nazev"] == "A"

    umim = client.get("/api/otazky?filtr=umim").json()
    assert [o["nazev"] for o in umim] == ["První", "Druhá"]
    assert all(o["okruh_nazev"] == "A" for o in umim)

    vsechny = client.get("/api/otazky").json()
    assert [o["nazev"] for o in vsechny] == ["První", "Druhá", "Třetí"]
    assert client.get("/api/otazky?filtr=nesmysl").status_code == 400


def test_filter_is_isolated_between_accounts(seeded):
    a = new_client(seeded)
    a.post("/api/register", json={"username": "aaa", "password": "heslo123"})
    okruh = a.get("/api/okruhy").json()[0]["id"]
    otazka = a.get(f"/api/okruhy/{okruh}/otazky").json()[0]["id"]
    a.patch(f"/api/otazky/{otazka}", json={"problem": True, "umim": True})

    b = new_client(seeded)
    b.post("/api/register", json={"username": "bbb", "password": "heslo123"})
    assert b.get("/api/otazky?filtr=problem").json() == []
    assert b.get("/api/otazky?filtr=umim").json() == []


def test_activity_is_recorded_and_returned(client):
    from datetime import datetime, timezone

    today = datetime.now(timezone.utc).date().isoformat()
    assert client.get("/api/aktivita").json() == []

    okruh = client.post("/api/okruhy", json={"nazev": "Aktivita"}).json()
    otazka = client.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "Q"}).json()

    client.patch(f"/api/otazky/{otazka['id']}", json={"umim": True})
    client.patch(f"/api/otazky/{otazka['id']}", json={"umim": False})
    client.patch(f"/api/otazky/{otazka['id']}", json={"problem": True})
    client.put(f"/api/otazky/{otazka['id']}/pdf", files={"file": ("a.pdf", PDF, "application/pdf")})
    assert client.post("/api/aktivita").status_code == 200

    data = client.get("/api/aktivita").json()
    assert data == [{"den": today, "pocet": 5}]


def test_activity_is_isolated_between_accounts(seeded):
    a = new_client(seeded)
    a.post("/api/register", json={"username": "aaa", "password": "heslo123"})
    a.post("/api/aktivita")
    assert len(a.get("/api/aktivita").json()) == 1

    b = new_client(seeded)
    b.post("/api/register", json={"username": "bbb", "password": "heslo123"})
    assert b.get("/api/aktivita").json() == []


def test_activity_backfill_from_history(app):
    from datetime import datetime, timedelta, timezone

    from app.activity_backfill import backfill_all
    from app.models import Aktivita, Okruh, Otazka, User

    c = new_client(app)
    c.post("/api/register", json={"username": "backfill", "password": "heslo123"})
    okruh = c.post("/api/okruhy", json={"nazev": "Dějepis"}).json()
    q1 = c.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "První"}).json()
    c.post(f"/api/okruhy/{okruh['id']}/otazky", json={"nazev": "Druhá"})

    now = datetime.now(timezone.utc)
    with app.state.session_factory() as db:
        user = db.query(User).filter_by(username="backfill").one()
        okruh_row = db.get(Okruh, okruh["id"])
        # simulace šablony zkopírované při registraci
        user.vytvoreno = now - timedelta(days=10)
        okruh_row.vytvoreno = user.vytvoreno
        qs = db.query(Otazka).filter_by(okruh_id=okruh["id"]).order_by(Otazka.id).all()
        for q in qs:
            q.upraveno = user.vytvoreno  # nedotčené kopie
        qs[0].upraveno = now - timedelta(days=4)  # jedna opravdu upravená
        db.commit()

    with app.state.session_factory() as db:
        result = backfill_all(db)
    assert "backfill" in result
    added = result["backfill"]
    assert list(added.keys()) == [(now - timedelta(days=4)).date()]

    with app.state.session_factory() as db:
        rows = db.query(Aktivita).all()
        assert [(r.den, r.pocet) for r in rows] == [((now - timedelta(days=4)).date(), 1)]
        # idempotence: podruhé už nic nepřidá
        again = backfill_all(db)
        assert again["backfill"] == {}
