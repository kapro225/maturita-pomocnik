"""Doplnění historie aktivity z časových značek existujících dat.

Pro každého uživatele projde:
- upravené otázky (otazka.upraveno) – vynechá nedotčené otázky zkopírované při registraci,
- ručně vytvořené okruhy (okruh.vytvoreno),
- vygenerované kvízy (kviz.vytvoreno / upraveno),
- dny generování kvízů (ai_vyuziti).

Doplňuje jen dny PŘED prvním už zaznamenaným dnem v tabulce aktivita
(pokud tam žádný není, tak před dnešní den). Je idempotentní.
"""

from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Aktivita, AiVyuziti, Kviz, Okruh, Otazka, User

# Okruhy a otázky zkopírované při registraci vzniknou během okamžiku;
# tohle okno je odliší od skutečných pozdějších úprav.
INITIAL_WINDOW = timedelta(seconds=30)


def _utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def backfill_user(db: Session, user: User) -> dict[date, int]:
    t0 = _utc(user.vytvoreno)
    earliest = db.scalar(select(func.min(Aktivita.den)).where(Aktivita.user_id == user.id))
    cutoff = earliest or datetime.now(timezone.utc).date()
    counts: dict[date, int] = defaultdict(int)

    def add(day: date, amount: int = 1) -> None:
        if day < cutoff:
            counts[day] += amount

    # Otázky: upravené po prvotním zkopírování šablony
    rows = db.execute(
        select(Otazka.upraveno, Okruh.vytvoreno)
        .join(Okruh, Otazka.okruh_id == Okruh.id)
        .where(Okruh.user_id == user.id)
    ).all()
    for upraveno, okruh_vytvoreno in rows:
        up = _utc(upraveno)
        ok = _utc(okruh_vytvoreno)
        if ok <= t0 + INITIAL_WINDOW and up <= ok + INITIAL_WINDOW:
            continue  # nedotčená otázka zkopírovaná při registraci
        add(up.date())

    # Ručně vytvořené okruhy po registraci
    for (vytvoreno,) in db.execute(select(Okruh.vytvoreno).where(Okruh.user_id == user.id)):
        created = _utc(vytvoreno)
        if created > t0 + INITIAL_WINDOW:
            add(created.date())

    # Kvízy
    quiz_rows = db.execute(
        select(Kviz.vytvoreno, Kviz.upraveno)
        .join(Otazka, Kviz.otazka_id == Otazka.id)
        .join(Okruh, Otazka.okruh_id == Okruh.id)
        .where(Okruh.user_id == user.id)
    ).all()
    for vytvoreno, upraveno in quiz_rows:
        d1 = _utc(vytvoreno).date()
        d2 = _utc(upraveno).date()
        add(d1)
        if d2 != d1:
            add(d2)

    # Dny generování kvízů
    for den, pocet in db.execute(
        select(AiVyuziti.den, AiVyuziti.pocet).where(AiVyuziti.user_id == user.id)
    ).all():
        add(den, max(1, pocet))

    for den, pocet in counts.items():
        db.add(Aktivita(user_id=user.id, den=den, pocet=pocet))
    db.commit()
    return dict(counts)


def backfill_all(db: Session) -> dict[str, dict[date, int]]:
    result: dict[str, dict[date, int]] = {}
    for user in db.scalars(select(User).order_by(User.id)).all():
        result[user.username] = backfill_user(db, user)
    return result
