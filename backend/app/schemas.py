from datetime import date, datetime

from pydantic import BaseModel, Field


class LoginIn(BaseModel):
    username: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=1, max_length=200)


class RegisterIn(BaseModel):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9_.-]+$")
    password: str = Field(min_length=6, max_length=200)


class OkruhIn(BaseModel):
    nazev: str = Field(min_length=1, max_length=200)


class OkruhPatch(BaseModel):
    nazev: str | None = Field(default=None, min_length=1, max_length=200)
    poradi: int | None = None


class OkruhOut(BaseModel):
    id: int
    nazev: str
    poradi: int
    pocet: int
    umim: int
    problem: int


class OtazkaIn(BaseModel):
    nazev: str = Field(min_length=1, max_length=500)


class OtazkaPatch(BaseModel):
    nazev: str | None = Field(default=None, min_length=1, max_length=500)
    umim: bool | None = None
    problem: bool | None = None
    poradi: int | None = None


class OtazkaOut(BaseModel):
    id: int
    okruh_id: int
    nazev: str
    poradi: int
    umim: bool
    problem: bool
    ma_pdf: bool
    pdf_nazev: str | None
    upraveno: datetime


class KvizOtazkaOut(BaseModel):
    id: int
    poradi: int
    typ: str
    text: str
    moznosti: list[str] | None = None
    spravna: int | None = None
    vzorova_odpoved: str | None = None
    vysvetleni: str
    zdroj: str | None = None


class KvizOut(BaseModel):
    id: int
    otazka_id: int
    stav: str
    chyba: str | None
    model: str | None
    vytvoreno: datetime
    upraveno: datetime
    otazky: list[KvizOtazkaOut]
    prubeh: dict | None = None


class KvizPrubehIn(BaseModel):
    index: int = Field(ge=0, le=100)
    selected: int | None = Field(default=None, ge=0, le=3)
    revealed: bool = False
    open_text: str = Field(default="", max_length=5000)
    results: list[bool] = Field(default_factory=list, max_length=100)


class OtazkaPrehledOut(OtazkaOut):
    okruh_nazev: str


class AktivitaOut(BaseModel):
    den: date
    pocet: int


class KosPolozkaOut(BaseModel):
    typ: str
    id: int
    nazev: str
    okruh_id: int | None = None
    okruh_nazev: str | None = None
    pocet_otazek: int | None = None
    ma_pdf: bool | None = None
    zbyva_sekund: int


class KvizPrehledOut(BaseModel):
    otazka_id: int
    otazka_nazev: str
    okruh_nazev: str
    stav: str
    pocet_otazek: int
    prubeh: dict | None = None
    upraveno: datetime


class AiLimitOut(BaseModel):
    limit: int
    vyuzito: int
    zbyva: int
    reset_utc: datetime
    ai: bool
