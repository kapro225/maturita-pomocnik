"""Jednorázový import okruhů a otázek ze složky Zdroje.

Spuštění z složky backend:  python -m scripts.seed ../Zdroje
Vytvoří šablony okruhů (user_id NULL), ze kterých se kopírují účty při registraci.
Idempotentní: šablona se stejným názvem se znovu nevytváří.
"""

import sys
from pathlib import Path

import docx
from sqlalchemy import select

from app.config import load_settings
from app.db import make_session_factory
from app.models import Okruh, Otazka

SKIP_PREFIXES = ("V Teplicích", "MATURITNÍ", "POZOR", "CAUTION")
SKIP_EXACT = {"ICT1", "ICT2", "Anglický jazyk", "Anglický jazyk – odborná část"}
SKIP_CONTAINS = ("Topics for the field of study",)

SOURCES = [
    ("ICT1", "ICT1/*.docx"),
    ("ICT2", "ICT2/*.docx"),
    ("AJ – témata", "AJ-Temata/*.docx"),
    ("AJ – odborná témata", "AJ-doplnujici-temata/*.docx"),
]


def read_questions(path: Path) -> list[str]:
    doc = docx.Document(str(path))
    questions = []
    for paragraph in doc.paragraphs:
        text = paragraph.text.replace("•", "").strip()
        if not text:
            continue
        if text.startswith(SKIP_PREFIXES) or text in SKIP_EXACT:
            continue
        if any(part in text for part in SKIP_CONTAINS):
            continue
        questions.append(text)
    return questions


def seed(zdroje: Path, database_url: str) -> None:
    factory = make_session_factory(database_url)
    with factory() as db:
        poradi = db.scalar(select(Okruh.poradi).order_by(Okruh.poradi.desc()).limit(1)) or 0
        for nazev, pattern in SOURCES:
            if db.scalar(select(Okruh).where(Okruh.nazev == nazev, Okruh.user_id.is_(None))):
                print(f"přeskakuji, okruh už existuje: {nazev}")
                continue
            poradi += 1
            okruh = Okruh(nazev=nazev, poradi=poradi)
            db.add(okruh)
            db.flush()
            files = sorted(zdroje.glob(pattern))
            if not files:
                print(f"chybí soubor pro okruh {nazev}: {pattern}")
                continue
            questions = read_questions(files[0])
            for i, text in enumerate(questions, start=1):
                db.add(Otazka(okruh_id=okruh.id, nazev=text, poradi=i))
            print(f"{nazev}: {len(questions)} otázek")

        if not db.scalar(select(Okruh).where(Okruh.nazev == "ČJ – četba", Okruh.user_id.is_(None))):
            db.add(Okruh(nazev="ČJ – četba", poradi=poradi + 1))
            print("ČJ – četba: prázdný okruh")
        db.commit()


if __name__ == "__main__":
    source = Path(sys.argv[1] if len(sys.argv) > 1 else "../Zdroje")
    seed(source, load_settings().database_url)
