from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, UploadFile, status
from fastapi.responses import Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ai import AiError, extract_pdf_text, generate_questions
from app.auth import hash_password, verify_password
from app.models import Aktivita, AiVyuziti, Kviz, KvizOtazka, Okruh, Otazka, User, utcnow
from app.schemas import (
    AiLimitOut,
    AktivitaOut,
    KosPolozkaOut,
    KvizOtazkaOut,
    KvizOut,
    KvizPrehledOut,
    KvizPrubehIn,
    LoginIn,
    OkruhIn,
    OkruhOut,
    OkruhPatch,
    OtazkaIn,
    OtazkaOut,
    OtazkaPatch,
    OtazkaPrehledOut,
    RegisterIn,
)

router = APIRouter(prefix="/api")

TRASH_RETENTION = timedelta(hours=24)


def get_session(request: Request):
    factory = request.app.state.session_factory
    with factory() as session:
        yield session


def get_storage(request: Request):
    return request.app.state.storage


def _utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _permanent_delete_okruh(db: Session, storage, okruh: Okruh) -> None:
    for otazka in list(okruh.otazky):
        if otazka.pdf_klic:
            storage.delete(otazka.pdf_klic)
    db.delete(okruh)


def purge_expired_trash(db: Session, storage) -> None:
    """Natrvalo smaže položky, které jsou v koši déle než 24 hodin."""
    limit = datetime.now(timezone.utc) - TRASH_RETENTION
    changed = False
    deleted_okruh_ids: set[int] = set()

    okruhy = db.scalars(
        select(Okruh).where(Okruh.smazano.is_not(None), Okruh.smazano <= limit)
    ).all()
    for okruh in okruhy:
        deleted_okruh_ids.add(okruh.id)
        _permanent_delete_okruh(db, storage, okruh)
        changed = True

    otazky = db.scalars(
        select(Otazka).where(Otazka.smazano.is_not(None), Otazka.smazano <= limit)
    ).all()
    for otazka in otazky:
        if otazka.okruh_id in deleted_okruh_ids:
            continue
        if otazka.pdf_klic:
            storage.delete(otazka.pdf_klic)
        db.delete(otazka)
        changed = True

    if changed:
        db.flush()
    kvizy = db.scalars(
        select(Kviz).where(Kviz.smazano.is_not(None), Kviz.smazano <= limit)
    ).all()
    for kviz in kvizy:
        db.delete(kviz)
        changed = True

    if changed:
        db.commit()


def current_user(request: Request, db: Session = Depends(get_session)) -> User:
    user_id = request.session.get("user_id")
    user = db.get(User, user_id) if user_id else None
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nepřihlášen")
    try:
        purge_expired_trash(db, request.app.state.storage)
    except Exception:
        db.rollback()
    return user


DB = Depends(get_session)
Store = Depends(get_storage)
Me = Depends(current_user)


def get_okruh_or_404(db: Session, okruh_id: int, user: User) -> Okruh:
    okruh = db.get(Okruh, okruh_id)
    if okruh is None or okruh.user_id != user.id or okruh.smazano is not None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Okruh nenalezen")
    return okruh


def get_otazka_or_404(db: Session, otazka_id: int, user: User) -> Otazka:
    otazka = db.get(Otazka, otazka_id)
    if (
        otazka is None
        or otazka.okruh.user_id != user.id
        or otazka.okruh.smazano is not None
        or otazka.smazano is not None
    ):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Otázka nenalezena")
    return otazka


def otazka_out(otazka: Otazka) -> OtazkaOut:
    return OtazkaOut(
        id=otazka.id,
        okruh_id=otazka.okruh_id,
        nazev=otazka.nazev,
        poradi=otazka.poradi,
        umim=otazka.umim,
        problem=otazka.problem,
        ma_pdf=otazka.pdf_klic is not None,
        pdf_nazev=otazka.pdf_nazev,
        upraveno=otazka.upraveno,
    )


def copy_templates_for(db: Session, user: User) -> None:
    templates = db.scalars(
        select(Okruh).where(Okruh.user_id.is_(None)).order_by(Okruh.poradi, Okruh.id)
    ).all()
    for template in templates:
        okruh = Okruh(
            user_id=user.id,
            nazev=template.nazev,
            poradi=template.poradi,
            otazky=[
                Otazka(nazev=o.nazev, poradi=o.poradi) for o in template.otazky
            ],
        )
        db.add(okruh)


def record_activity(db: Session, user: User, amount: int = 1) -> None:
    den = datetime.now(timezone.utc).date()
    row = db.scalar(
        select(Aktivita).where(Aktivita.user_id == user.id, Aktivita.den == den)
    )
    if row is None:
        db.add(Aktivita(user_id=user.id, den=den, pocet=amount))
    else:
        row.pocet += amount


@router.post("/register", status_code=201)
def register(body: RegisterIn, request: Request, db: Session = DB):
    username = body.username.lower()
    if db.scalar(select(User).where(User.username == username)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Toto jméno je už obsazené")
    user = User(username=username, password_hash=hash_password(body.password))
    db.add(user)
    db.flush()
    copy_templates_for(db, user)
    db.commit()
    request.session["user_id"] = user.id
    return {"username": user.username}


@router.post("/login")
def login(body: LoginIn, request: Request, db: Session = DB):
    user = db.scalar(select(User).where(User.username == body.username.lower()))
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Špatné jméno nebo heslo")
    request.session["user_id"] = user.id
    return {"username": user.username}


@router.post("/logout")
def logout(request: Request):
    request.session.clear()
    return {"ok": True}


@router.get("/me")
def me(request: Request, user: User = Me):
    return {
        "username": user.username,
        "ai": user.username in request.app.state.settings.ai_users,
    }


@router.get("/okruhy", response_model=list[OkruhOut])
def list_okruhy(user: User = Me, db: Session = DB):
    rows = db.execute(
        select(
            Okruh.id,
            Okruh.nazev,
            Okruh.poradi,
            func.count(Otazka.id),
            func.count(Otazka.id).filter(Otazka.umim.is_(True)),
            func.count(Otazka.id).filter(Otazka.problem.is_(True)),
        )
        .outerjoin(
            Otazka,
            (Otazka.okruh_id == Okruh.id) & (Otazka.smazano.is_(None)),
        )
        .where(Okruh.user_id == user.id, Okruh.smazano.is_(None))
        .group_by(Okruh.id)
        .order_by(Okruh.poradi, Okruh.id)
    ).all()
    return [
        OkruhOut(id=r[0], nazev=r[1], poradi=r[2], pocet=r[3], umim=r[4], problem=r[5])
        for r in rows
    ]


@router.post("/okruhy", response_model=OkruhOut, status_code=201)
def create_okruh(body: OkruhIn, user: User = Me, db: Session = DB):
    max_poradi = db.scalar(select(func.max(Okruh.poradi)).where(Okruh.user_id == user.id)) or 0
    okruh = Okruh(user_id=user.id, nazev=body.nazev.strip(), poradi=max_poradi + 1)
    db.add(okruh)
    db.commit()
    return OkruhOut(id=okruh.id, nazev=okruh.nazev, poradi=okruh.poradi, pocet=0, umim=0, problem=0)


@router.patch("/okruhy/{okruh_id}")
def patch_okruh(okruh_id: int, body: OkruhPatch, user: User = Me, db: Session = DB):
    okruh = get_okruh_or_404(db, okruh_id, user)
    if body.nazev is not None:
        okruh.nazev = body.nazev.strip()
    if body.poradi is not None:
        okruh.poradi = body.poradi
    db.commit()
    return {"id": okruh.id, "nazev": okruh.nazev, "poradi": okruh.poradi}


@router.delete("/okruhy/{okruh_id}")
def delete_okruh(okruh_id: int, user: User = Me, db: Session = DB):
    okruh = get_okruh_or_404(db, okruh_id, user)
    okruh.smazano = utcnow()
    db.commit()
    return {"ok": True, "presunuto_do_kose": True}


@router.get("/okruhy/{okruh_id}/otazky", response_model=list[OtazkaOut])
def list_otazky(okruh_id: int, user: User = Me, db: Session = DB):
    okruh = get_okruh_or_404(db, okruh_id, user)
    return [otazka_out(o) for o in okruh.otazky if o.smazano is None]


@router.post("/okruhy/{okruh_id}/otazky", response_model=OtazkaOut, status_code=201)
def create_otazka(okruh_id: int, body: OtazkaIn, user: User = Me, db: Session = DB):
    okruh = get_okruh_or_404(db, okruh_id, user)
    max_poradi = max((o.poradi for o in okruh.otazky if o.smazano is None), default=0)
    otazka = Otazka(okruh_id=okruh.id, nazev=body.nazev.strip(), poradi=max_poradi + 1)
    db.add(otazka)
    db.commit()
    return otazka_out(otazka)


@router.get("/otazky", response_model=list[OtazkaPrehledOut])
def list_vsechny_otazky(filtr: str | None = None, user: User = Me, db: Session = DB):
    if filtr not in (None, "problem", "umim"):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Neznámý filtr")
    stmt = (
        select(Otazka, Okruh.nazev)
        .join(Okruh, Otazka.okruh_id == Okruh.id)
        .where(
            Okruh.user_id == user.id,
            Okruh.smazano.is_(None),
            Otazka.smazano.is_(None),
        )
    )
    if filtr == "problem":
        stmt = stmt.where(Otazka.problem.is_(True))
    elif filtr == "umim":
        stmt = stmt.where(Otazka.umim.is_(True))
    stmt = stmt.order_by(Okruh.poradi, Okruh.id, Otazka.poradi, Otazka.id)
    rows = db.execute(stmt).all()
    return [
        OtazkaPrehledOut(**otazka_out(otazka).model_dump(), okruh_nazev=nazev)
        for otazka, nazev in rows
    ]


@router.get("/otazky/{otazka_id}", response_model=OtazkaOut)
def get_otazka(otazka_id: int, user: User = Me, db: Session = DB):
    return otazka_out(get_otazka_or_404(db, otazka_id, user))


@router.patch("/otazky/{otazka_id}", response_model=OtazkaOut)
def patch_otazka(otazka_id: int, body: OtazkaPatch, user: User = Me, db: Session = DB):
    otazka = get_otazka_or_404(db, otazka_id, user)
    data = body.model_dump(exclude_unset=True)
    status_changed = any(
        data.get(key) is not None and data[key] != getattr(otazka, key)
        for key in ("umim", "problem")
    )
    if data.get("nazev") is not None:
        otazka.nazev = data["nazev"].strip()
    if data.get("umim") is not None:
        otazka.umim = data["umim"]
    if data.get("problem") is not None:
        otazka.problem = data["problem"]
    if data.get("poradi") is not None:
        otazka.poradi = data["poradi"]
    otazka.upraveno = utcnow()
    if status_changed:
        record_activity(db, user)
    db.commit()
    return otazka_out(otazka)


@router.delete("/otazky/{otazka_id}")
def delete_otazka(otazka_id: int, user: User = Me, db: Session = DB):
    otazka = get_otazka_or_404(db, otazka_id, user)
    otazka.smazano = utcnow()
    db.commit()
    return {"ok": True, "presunuto_do_kose": True}


@router.put("/otazky/{otazka_id}/pdf", response_model=OtazkaOut)
async def upload_pdf(
    otazka_id: int,
    request: Request,
    file: UploadFile,
    user: User = Me,
    db: Session = DB,
    storage=Store,
):
    otazka = get_otazka_or_404(db, otazka_id, user)
    settings = request.app.state.settings
    data = await file.read(settings.max_pdf_bytes + 1)
    if len(data) > settings.max_pdf_bytes:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "PDF je větší než 50 MB")
    if not data.startswith(b"%PDF"):
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Soubor není PDF")

    old_key = otazka.pdf_klic
    new_key = storage.new_key(user.id, otazka.id)
    storage.save(new_key, data)
    otazka.pdf_klic = new_key
    otazka.pdf_nazev = (file.filename or "vypracovani.pdf")[:500]
    otazka.upraveno = utcnow()
    record_activity(db, user)
    db.commit()
    if old_key:
        storage.delete(old_key)
    return otazka_out(otazka)


@router.get("/otazky/{otazka_id}/pdf")
def get_pdf(otazka_id: int, user: User = Me, db: Session = DB, storage=Store):
    otazka = get_otazka_or_404(db, otazka_id, user)
    if not otazka.pdf_klic:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "PDF zatím není nahrané")
    filename = otazka.pdf_nazev or "vypracovani.pdf"
    return Response(
        content=storage.read(otazka.pdf_klic),
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{filename}"'},
    )


@router.delete("/otazky/{otazka_id}/pdf", response_model=OtazkaOut)
def delete_pdf(otazka_id: int, user: User = Me, db: Session = DB, storage=Store):
    otazka = get_otazka_or_404(db, otazka_id, user)
    if otazka.pdf_klic:
        storage.delete(otazka.pdf_klic)
    otazka.pdf_klic = None
    otazka.pdf_nazev = None
    otazka.upraveno = utcnow()
    db.commit()
    return otazka_out(otazka)


def kviz_out(kviz: Kviz) -> KvizOut:
    return KvizOut(
        id=kviz.id,
        otazka_id=kviz.otazka_id,
        stav=kviz.stav,
        chyba=kviz.chyba,
        model=kviz.model,
        vytvoreno=kviz.vytvoreno,
        upraveno=kviz.upraveno,
        prubeh=kviz.prubeh,
        otazky=[
            KvizOtazkaOut(
                id=o.id,
                poradi=o.poradi,
                typ=o.typ,
                text=o.text,
                moznosti=o.moznosti,
                spravna=o.spravna,
                vzorova_odpoved=o.vzorova_odpoved,
                vysvetleni=o.vysvetleni,
                zdroj=o.zdroj,
            )
            for o in kviz.otazky
        ],
    )


def _ai_limit_reached(db: Session, user: User, settings) -> bool:
    den = datetime.now(timezone.utc).date()
    vyuziti = db.scalar(
        select(AiVyuziti).where(AiVyuziti.user_id == user.id, AiVyuziti.den == den)
    )
    return vyuziti is not None and vyuziti.pocet >= settings.ai_daily_limit


def _spend_ai_credit(db: Session, user: User) -> None:
    den = datetime.now(timezone.utc).date()
    vyuziti = db.scalar(
        select(AiVyuziti).where(AiVyuziti.user_id == user.id, AiVyuziti.den == den)
    )
    if vyuziti is None:
        db.add(AiVyuziti(user_id=user.id, den=den, pocet=1))
    else:
        vyuziti.pocet += 1


def run_generation(session_factory, storage, settings, otazka_id: int, kviz_id: int) -> None:
    """Běží na pozadí po odeslání odpovědi. Nikdy nesmí vyhodit výjimku ven."""
    with session_factory() as db:
        try:
            kviz = db.get(Kviz, kviz_id)
            otazka = db.get(Otazka, otazka_id)
            if kviz is None or otazka is None or not otazka.pdf_klic:
                return
            try:
                text = extract_pdf_text(storage.read(otazka.pdf_klic))
                questions, model = generate_questions(text, settings)
            except AiError as exc:
                kviz.stav = "error"
                kviz.chyba = str(exc)[:500]
                kviz.upraveno = utcnow()
                db.commit()
                return
            for i, q in enumerate(questions, start=1):
                db.add(
                    KvizOtazka(
                        kviz_id=kviz.id,
                        poradi=i,
                        typ=q["typ"],
                        text=q["text"],
                        moznosti=q["moznosti"],
                        spravna=q["spravna"],
                        vzorova_odpoved=q["vzorova_odpoved"],
                        vysvetleni=q["vysvetleni"],
                        zdroj=q.get("zdroj"),
                    )
                )
            kviz.stav = "ready"
            kviz.model = model[:100]
            kviz.chyba = None
            kviz.upraveno = utcnow()
            db.commit()
        except Exception:
            db.rollback()
            try:
                kviz = db.get(Kviz, kviz_id)
                if kviz is not None:
                    kviz.stav = "error"
                    kviz.chyba = "Generování kvízu se nepovedlo. Zkus to prosím znovu."
                    kviz.upraveno = utcnow()
                    db.commit()
            except Exception:
                pass


@router.get("/otazky/{otazka_id}/kviz", response_model=KvizOut)
def get_kviz(otazka_id: int, user: User = Me, db: Session = DB):
    otazka = get_otazka_or_404(db, otazka_id, user)
    kviz = db.scalar(
        select(Kviz).where(Kviz.otazka_id == otazka.id, Kviz.smazano.is_(None))
    )
    if kviz is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Kvíz zatím není vytvořený")
    return kviz_out(kviz)


@router.post("/otazky/{otazka_id}/kviz", response_model=KvizOut, status_code=202)
def create_kviz(
    otazka_id: int,
    request: Request,
    background_tasks: BackgroundTasks,
    user: User = Me,
    db: Session = DB,
):
    settings = request.app.state.settings
    if user.username not in settings.ai_users:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "AI kvízy jsou zatím dostupné jen pro vybrané účty")
    otazka = get_otazka_or_404(db, otazka_id, user)
    if not otazka.pdf_klic:
        raise HTTPException(status.HTTP_409_CONFLICT, "Nejdřív nahraj PDF, z kterého se kvíz vytvoří")

    kviz = db.scalar(select(Kviz).where(Kviz.otazka_id == otazka.id))
    if kviz is not None and kviz.stav == "generating" and kviz.smazano is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "Kvíz se právě generuje")
    if _ai_limit_reached(db, user, settings):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Denní limit generování kvízů ({settings.ai_daily_limit}) je vyčerpaný. Zkus to zítra.",
        )

    _spend_ai_credit(db, user)
    record_activity(db, user)
    if kviz is None:
        kviz = Kviz(otazka_id=otazka.id, stav="generating")
        db.add(kviz)
    else:
        kviz.stav = "generating"
        kviz.chyba = None
        kviz.prubeh = None
        kviz.smazano = None
        kviz.upraveno = utcnow()
        for old in list(kviz.otazky):
            db.delete(old)
    db.commit()

    background_tasks.add_task(
        run_generation,
        request.app.state.session_factory,
        request.app.state.storage,
        settings,
        otazka.id,
        kviz.id,
    )
    db.refresh(kviz)
    return kviz_out(kviz)


@router.delete("/otazky/{otazka_id}/kviz")
def delete_kviz(otazka_id: int, user: User = Me, db: Session = DB):
    otazka = get_otazka_or_404(db, otazka_id, user)
    kviz = db.scalar(
        select(Kviz).where(Kviz.otazka_id == otazka.id, Kviz.smazano.is_(None))
    )
    if kviz is not None:
        kviz.smazano = utcnow()
        db.commit()
        return {"ok": True, "presunuto_do_kose": True}
    return {"ok": True}


@router.get("/aktivita", response_model=list[AktivitaOut])
def get_aktivita(user: User = Me, db: Session = DB):
    rows = db.scalars(
        select(Aktivita)
        .where(Aktivita.user_id == user.id)
        .order_by(Aktivita.den)
    ).all()
    return [AktivitaOut(den=r.den, pocet=r.pocet) for r in rows]


@router.post("/aktivita")
def add_aktivita(user: User = Me, db: Session = DB):
    record_activity(db, user)
    db.commit()
    return {"ok": True}


@router.get("/kos", response_model=list[KosPolozkaOut])
def get_kos(user: User = Me, db: Session = DB):
    now = datetime.now(timezone.utc)
    items: list[KosPolozkaOut] = []

    okruhy = db.scalars(
        select(Okruh)
        .where(Okruh.user_id == user.id, Okruh.smazano.is_not(None))
        .order_by(Okruh.smazano.desc())
    ).all()
    for okruh in okruhy:
        zbyva = int((_utc(okruh.smazano) + TRASH_RETENTION - now).total_seconds())
        items.append(
            KosPolozkaOut(
                typ="okruh",
                id=okruh.id,
                nazev=okruh.nazev,
                pocet_otazek=len(okruh.otazky),
                zbyva_sekund=max(0, zbyva),
            )
        )

    otazky = db.execute(
        select(Otazka, Okruh.nazev)
        .join(Okruh, Otazka.okruh_id == Okruh.id)
        .where(
            Okruh.user_id == user.id,
            Okruh.smazano.is_(None),
            Otazka.smazano.is_not(None),
        )
        .order_by(Otazka.smazano.desc())
    ).all()
    for otazka, okruh_nazev in otazky:
        zbyva = int((_utc(otazka.smazano) + TRASH_RETENTION - now).total_seconds())
        items.append(
            KosPolozkaOut(
                typ="otazka",
                id=otazka.id,
                nazev=otazka.nazev,
                okruh_id=otazka.okruh_id,
                okruh_nazev=okruh_nazev,
                ma_pdf=otazka.pdf_klic is not None,
                zbyva_sekund=max(0, zbyva),
            )
        )

    kvizy = db.execute(
        select(Kviz, Otazka.nazev, Okruh.nazev)
        .join(Otazka, Kviz.otazka_id == Otazka.id)
        .join(Okruh, Otazka.okruh_id == Okruh.id)
        .where(
            Okruh.user_id == user.id,
            Okruh.smazano.is_(None),
            Otazka.smazano.is_(None),
            Kviz.smazano.is_not(None),
        )
        .order_by(Kviz.smazano.desc())
    ).all()
    for kviz, otazka_nazev, okruh_nazev in kvizy:
        zbyva = int((_utc(kviz.smazano) + TRASH_RETENTION - now).total_seconds())
        items.append(
            KosPolozkaOut(
                typ="kviz",
                id=kviz.id,
                nazev=otazka_nazev,
                okruh_nazev=okruh_nazev,
                pocet_otazek=len(kviz.otazky),
                zbyva_sekund=max(0, zbyva),
            )
        )

    items.sort(key=lambda i: i.zbyva_sekund)
    return items


def _trashed_okruh_or_404(db: Session, okruh_id: int, user: User) -> Okruh:
    okruh = db.scalar(
        select(Okruh).where(
            Okruh.id == okruh_id,
            Okruh.user_id == user.id,
            Okruh.smazano.is_not(None),
        )
    )
    if okruh is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "V koši nenalezeno")
    return okruh


def _trashed_otazka_or_404(db: Session, otazka_id: int, user: User) -> Otazka:
    otazka = db.scalar(
        select(Otazka)
        .join(Okruh, Otazka.okruh_id == Okruh.id)
        .where(
            Otazka.id == otazka_id,
            Okruh.user_id == user.id,
            Okruh.smazano.is_(None),
            Otazka.smazano.is_not(None),
        )
    )
    if otazka is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "V koši nenalezeno")
    return otazka


def _trashed_kviz_or_404(db: Session, kviz_id: int, user: User) -> Kviz:
    kviz = db.scalar(
        select(Kviz)
        .join(Otazka, Kviz.otazka_id == Otazka.id)
        .join(Okruh, Otazka.okruh_id == Okruh.id)
        .where(
            Kviz.id == kviz_id,
            Okruh.user_id == user.id,
            Okruh.smazano.is_(None),
            Otazka.smazano.is_(None),
            Kviz.smazano.is_not(None),
        )
    )
    if kviz is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "V koši nenalezeno")
    return kviz


@router.post("/kos/{typ}/{polozka_id}/obnovit")
def restore_from_kos(typ: str, polozka_id: int, user: User = Me, db: Session = DB):
    if typ == "okruh":
        okruh = _trashed_okruh_or_404(db, polozka_id, user)
        okruh.smazano = None
    elif typ == "otazka":
        otazka = _trashed_otazka_or_404(db, polozka_id, user)
        otazka.smazano = None
    elif typ == "kviz":
        kviz = _trashed_kviz_or_404(db, polozka_id, user)
        kviz.smazano = None
    else:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Neznámý typ položky")
    db.commit()
    return {"ok": True}


@router.delete("/kos/{typ}/{polozka_id}")
def delete_from_kos(typ: str, polozka_id: int, user: User = Me, db: Session = DB, storage=Store):
    if typ == "okruh":
        okruh = _trashed_okruh_or_404(db, polozka_id, user)
        _permanent_delete_okruh(db, storage, okruh)
    elif typ == "otazka":
        otazka = _trashed_otazka_or_404(db, polozka_id, user)
        if otazka.pdf_klic:
            storage.delete(otazka.pdf_klic)
        db.delete(otazka)
    elif typ == "kviz":
        kviz = _trashed_kviz_or_404(db, polozka_id, user)
        db.delete(kviz)
    else:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Neznámý typ položky")
    db.commit()
    return {"ok": True}


@router.delete("/kos")
def empty_kos(user: User = Me, db: Session = DB, storage=Store):
    okruhy = db.scalars(
        select(Okruh).where(Okruh.user_id == user.id, Okruh.smazano.is_not(None))
    ).all()
    deleted_okruh_ids = {o.id for o in okruhy}
    for okruh in okruhy:
        _permanent_delete_okruh(db, storage, okruh)

    otazky = db.scalars(
        select(Otazka)
        .join(Okruh, Otazka.okruh_id == Okruh.id)
        .where(Okruh.user_id == user.id, Otazka.smazano.is_not(None))
    ).all()
    for otazka in otazky:
        if otazka.okruh_id in deleted_okruh_ids:
            continue
        if otazka.pdf_klic:
            storage.delete(otazka.pdf_klic)
        db.delete(otazka)

    db.flush()
    kvizy = db.scalars(
        select(Kviz)
        .join(Otazka, Kviz.otazka_id == Otazka.id)
        .join(Okruh, Otazka.okruh_id == Okruh.id)
        .where(Okruh.user_id == user.id, Kviz.smazano.is_not(None))
    ).all()
    for kviz in kvizy:
        db.delete(kviz)

    db.commit()
    return {"ok": True}


@router.put("/otazky/{otazka_id}/kviz/prubeh")
def save_kviz_progress(
    otazka_id: int,
    body: KvizPrubehIn,
    user: User = Me,
    db: Session = DB,
):
    otazka = get_otazka_or_404(db, otazka_id, user)
    kviz = db.scalar(
        select(Kviz).where(Kviz.otazka_id == otazka.id, Kviz.smazano.is_(None))
    )
    if kviz is None or kviz.stav != "ready":
        raise HTTPException(status.HTTP_409_CONFLICT, "Kvíz není připravený")
    if kviz.otazky and body.index >= len(kviz.otazky):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Neplatná pozice v kvízu")
    kviz.prubeh = body.model_dump()
    db.commit()
    return {"ok": True}


@router.delete("/otazky/{otazka_id}/kviz/prubeh")
def delete_kviz_progress(otazka_id: int, user: User = Me, db: Session = DB):
    otazka = get_otazka_or_404(db, otazka_id, user)
    kviz = db.scalar(
        select(Kviz).where(Kviz.otazka_id == otazka.id, Kviz.smazano.is_(None))
    )
    if kviz is not None and kviz.prubeh is not None:
        kviz.prubeh = None
        db.commit()
    return {"ok": True}


@router.get("/kvizy", response_model=list[KvizPrehledOut])
def list_kvizy(user: User = Me, db: Session = DB):
    rows = db.execute(
        select(Kviz, Otazka.nazev, Okruh.nazev)
        .join(Otazka, Kviz.otazka_id == Otazka.id)
        .join(Okruh, Otazka.okruh_id == Okruh.id)
        .where(
            Okruh.user_id == user.id,
            Okruh.smazano.is_(None),
            Otazka.smazano.is_(None),
            Kviz.smazano.is_(None),
            Kviz.stav.in_(("ready", "generating")),
        )
        .order_by(Okruh.poradi, Okruh.id, Otazka.poradi, Otazka.id)
    ).all()
    return [
        KvizPrehledOut(
            otazka_id=kviz.otazka_id,
            otazka_nazev=otazka_nazev,
            okruh_nazev=okruh_nazev,
            stav=kviz.stav,
            pocet_otazek=len(kviz.otazky),
            prubeh=kviz.prubeh,
            upraveno=kviz.upraveno,
        )
        for kviz, otazka_nazev, okruh_nazev in rows
    ]


@router.get("/ai-vyuziti", response_model=AiLimitOut)
def get_ai_vyuziti(request: Request, user: User = Me, db: Session = DB):
    settings = request.app.state.settings
    den = datetime.now(timezone.utc).date()
    row = db.scalar(
        select(AiVyuziti).where(AiVyuziti.user_id == user.id, AiVyuziti.den == den)
    )
    vyuzito = row.pocet if row is not None else 0
    limit = settings.ai_daily_limit
    dalsi_den = datetime(den.year, den.month, den.day, tzinfo=timezone.utc) + timedelta(days=1)
    return AiLimitOut(
        limit=limit,
        vyuzito=vyuzito,
        zbyva=max(0, limit - vyuzito),
        reset_utc=dalsi_den,
        ai=user.username in settings.ai_users,
    )
