"""Jednorázové doplnění historie aktivity: python -m scripts.backfill_activity"""

from app.activity_backfill import backfill_all
from app.config import load_settings
from app.db import make_session_factory


def main() -> None:
    factory = make_session_factory(load_settings().database_url)
    with factory() as db:
        result = backfill_all(db)
    if not result:
        print("Žádní uživatelé")
        return
    for username, days in result.items():
        if not days:
            print(f"{username}: nic k doplnění")
            continue
        print(f"{username}: doplněno {len(days)} dní")
        for day in sorted(days):
            print(f"  {day}: {days[day]}")


if __name__ == "__main__":
    main()
