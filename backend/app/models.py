from datetime import datetime, timezone

from sqlalchemy import ForeignKey, String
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

    okruh: Mapped[Okruh] = relationship(back_populates="otazky")
