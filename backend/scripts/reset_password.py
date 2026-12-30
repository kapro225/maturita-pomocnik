"""Reset hesla existujícího účtu.

Použití:  python -m scripts.reset_password <jmeno>
Heslo se zadá interaktivně a při psaní se nezobrazí.
"""

import getpass
import sys

from sqlalchemy import select

from app.auth import hash_password
from app.config import load_settings
from app.db import make_session_factory
from app.models import User


def main() -> None:
    if len(sys.argv) != 2:
        print("Použití: python -m scripts.reset_password <jmeno>")
        raise SystemExit(1)
    username = sys.argv[1].lower()
    factory = make_session_factory(load_settings().database_url)
    with factory() as db:
        user = db.scalar(select(User).where(User.username == username))
        if user is None:
            print(f"Účet {username} neexistuje")
            raise SystemExit(1)
        password = getpass.getpass("Nové heslo (alespoň 6 znaků): ")
        if len(password) < 6:
            print("Heslo je moc krátké")
            raise SystemExit(1)
        confirm = getpass.getpass("Znovu: ")
        if password != confirm:
            print("Hesla se neshodují")
            raise SystemExit(1)
        user.password_hash = hash_password(password)
        db.commit()
        print(f"Heslo účtu {username} bylo změněno")


if __name__ == "__main__":
    main()
