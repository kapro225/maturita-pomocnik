from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse, RedirectResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import hash_password, verify_password
from app.models import Okruh, Otazka, User, utcnow
from app.schemas import (
    LoginIn,
    OkruhIn,
    OkruhOut,
    OkruhPatch,
    OtazkaIn,
    OtazkaOut,
    OtazkaPatch,
    RegisterIn,
)

router = APIRouter(prefix="/api")


def get_session(request: Request):
    factory = request.app.state.session_factory
    with factory() as session:
        yield session


def get_storage(request: Request):
    return request.app.state.storage


def current_user(request: Request, db: Session = Depends(get_session)) -> User:
    user_id = request.session.get("user_id")
    user = db.get(User, user_id) if user_id else None
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nepřihlášen")
    return user


DB = Depends(get_session)
Store = Depends(get_storage)
Me = Depends(current_user)


def get_okruh_or_404(db: Session, okruh_id: int, user: User) -> Okruh:
    okruh = db.get(Okruh, okruh_id)
    if okruh is None or okruh.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Okruh nenalezen")
    return okruh


def get_otazka_or_404(db: Session, otazka_id: int, user: User) -> Otazka:
    otazka = db.get(Otazka, otazka_id)
    if otazka is None or otazka.okruh.user_id != user.id:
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
def me(user: User = Me):
    return {"username": user.username}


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
        .outerjoin(Otazka, Otazka.okruh_id == Okruh.id)
        .where(Okruh.user_id == user.id)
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
def delete_okruh(okruh_id: int, user: User = Me, db: Session = DB, storage=Store):
    okruh = get_okruh_or_404(db, okruh_id, user)
    for otazka in okruh.otazky:
        if otazka.pdf_klic:
            storage.delete(otazka.pdf_klic)
    db.delete(okruh)
    db.commit()
    return {"ok": True}


@router.get("/okruhy/{okruh_id}/otazky", response_model=list[OtazkaOut])
def list_otazky(okruh_id: int, user: User = Me, db: Session = DB):
    okruh = get_okruh_or_404(db, okruh_id, user)
    return [otazka_out(o) for o in okruh.otazky]


@router.post("/okruhy/{okruh_id}/otazky", response_model=OtazkaOut, status_code=201)
def create_otazka(okruh_id: int, body: OtazkaIn, user: User = Me, db: Session = DB):
    okruh = get_okruh_or_404(db, okruh_id, user)
    max_poradi = max((o.poradi for o in okruh.otazky), default=0)
    otazka = Otazka(okruh_id=okruh.id, nazev=body.nazev.strip(), poradi=max_poradi + 1)
    db.add(otazka)
    db.commit()
    return otazka_out(otazka)


@router.get("/otazky/{otazka_id}", response_model=OtazkaOut)
def get_otazka(otazka_id: int, user: User = Me, db: Session = DB):
    return otazka_out(get_otazka_or_404(db, otazka_id, user))


@router.patch("/otazky/{otazka_id}", response_model=OtazkaOut)
def patch_otazka(otazka_id: int, body: OtazkaPatch, user: User = Me, db: Session = DB):
    otazka = get_otazka_or_404(db, otazka_id, user)
    data = body.model_dump(exclude_unset=True)
    if data.get("nazev") is not None:
        otazka.nazev = data["nazev"].strip()
    if data.get("umim") is not None:
        otazka.umim = data["umim"]
    if data.get("problem") is not None:
        otazka.problem = data["problem"]
    if data.get("poradi") is not None:
        otazka.poradi = data["poradi"]
    otazka.upraveno = utcnow()
    db.commit()
    return otazka_out(otazka)


@router.delete("/otazky/{otazka_id}")
def delete_otazka(otazka_id: int, user: User = Me, db: Session = DB, storage=Store):
    otazka = get_otazka_or_404(db, otazka_id, user)
    if otazka.pdf_klic:
        storage.delete(otazka.pdf_klic)
    db.delete(otazka)
    db.commit()
    return {"ok": True}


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
    db.commit()
    if old_key:
        storage.delete(old_key)
    return otazka_out(otazka)


@router.get("/otazky/{otazka_id}/pdf")
def get_pdf(otazka_id: int, user: User = Me, db: Session = DB, storage=Store):
    otazka = get_otazka_or_404(db, otazka_id, user)
    if not otazka.pdf_klic:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "PDF zatím není nahrané")
    url = storage.presigned_url(otazka.pdf_klic)
    if url:
        return RedirectResponse(url, status_code=302)
    return FileResponse(
        storage.file_path(otazka.pdf_klic),
        media_type="application/pdf",
        filename=otazka.pdf_nazev or "vypracovani.pdf",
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
