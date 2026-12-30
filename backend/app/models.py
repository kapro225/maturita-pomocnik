from datetime import date, datetime, timezone

from sqlalchemy import JSON, Date, DateTime, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "uzivatel"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(32), unique=True)
    password_hash: Mapped[str] = mapped_column(String(300))
    vytvoreno: Mapped[datetime] = mapped_column(default=utcnow)


class Okruh(Base):
    __tablename__ = "okruh"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("uzivatel.id", ondelete="CASCADE"), default=None, index=True
    )
    nazev: Mapped[str] = mapped_column(String(200))
    poradi: Mapped[int] = mapped_column(default=0)
    vytvoreno: Mapped[datetime] = mapped_column(default=utcnow)
    smazano: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, nullable=True
    )

    otazky: Mapped[list["Otazka"]] = relationship(
        back_populates="okruh",
        cascade="all, delete-orphan",
        order_by="Otazka.poradi",
    )


class Otazka(Base):
    __tablename__ = "otazka"

    id: Mapped[int] = mapped_column(primary_key=True)
    okruh_id: Mapped[int] = mapped_column(ForeignKey("okruh.id", ondelete="CASCADE"))
    nazev: Mapped[str] = mapped_column(String(500))
    poradi: Mapped[int] = mapped_column(default=0)
    umim: Mapped[bool] = mapped_column(default=False)
    problem: Mapped[bool] = mapped_column(default=False)
    pdf_klic: Mapped[str | None] = mapped_column(String(500), default=None)
    pdf_nazev: Mapped[str | None] = mapped_column(String(500), default=None)
    upraveno: Mapped[datetime] = mapped_column(default=utcnow)
    smazano: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, nullable=True
    )

    okruh: Mapped[Okruh] = relationship(back_populates="otazky")
    kviz: Mapped["Kviz | None"] = relationship(
        back_populates="otazka", cascade="all, delete-orphan", uselist=False
    )


class Kviz(Base):
    __tablename__ = "kviz"

    id: Mapped[int] = mapped_column(primary_key=True)
    otazka_id: Mapped[int] = mapped_column(
        ForeignKey("otazka.id", ondelete="CASCADE"), unique=True
    )
    stav: Mapped[str] = mapped_column(String(20), default="generating")
    chyba: Mapped[str | None] = mapped_column(String(500), default=None)
    model: Mapped[str | None] = mapped_column(String(100), default=None)
    prubeh: Mapped[dict | None] = mapped_column(JSON, default=None, nullable=True)
    smazano: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None, nullable=True
    )
    vytvoreno: Mapped[datetime] = mapped_column(default=utcnow)
    upraveno: Mapped[datetime] = mapped_column(default=utcnow)

    otazka: Mapped[Otazka] = relationship(back_populates="kviz")
    otazky: Mapped[list["KvizOtazka"]] = relationship(
        back_populates="kviz",
        cascade="all, delete-orphan",
        order_by="KvizOtazka.poradi",
    )


class KvizOtazka(Base):
    __tablename__ = "kviz_otazka"

    id: Mapped[int] = mapped_column(primary_key=True)
    kviz_id: Mapped[int] = mapped_column(ForeignKey("kviz.id", ondelete="CASCADE"))
    poradi: Mapped[int] = mapped_column(default=0)
    typ: Mapped[str] = mapped_column(String(10))
    text: Mapped[str] = mapped_column(String(1000))
    moznosti: Mapped[list[str] | None] = mapped_column(JSON, default=None)
    spravna: Mapped[int | None] = mapped_column(Integer, default=None)
    vzorova_odpoved: Mapped[str | None] = mapped_column(String(2000), default=None)
    vysvetleni: Mapped[str] = mapped_column(String(2000), default="")
    zdroj: Mapped[str | None] = mapped_column(String(1000), default=None)

    kviz: Mapped[Kviz] = relationship(back_populates="otazky")


class AiVyuziti(Base):
    __tablename__ = "ai_vyuziti"
    __table_args__ = (UniqueConstraint("user_id", "den", name="uq_ai_vyuziti_user_den"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("uzivatel.id", ondelete="CASCADE"))
    den: Mapped[date] = mapped_column(Date)
    pocet: Mapped[int] = mapped_column(default=0)


class Aktivita(Base):
    __tablename__ = "aktivita"
    __table_args__ = (UniqueConstraint("user_id", "den", name="uq_aktivita_user_den"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("uzivatel.id", ondelete="CASCADE"))
    den: Mapped[date] = mapped_column(Date)
    pocet: Mapped[int] = mapped_column(default=1)
