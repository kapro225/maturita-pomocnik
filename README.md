# Maturitní pomocník

Osobní webová aplikace k maturitě: okruhy, otázky, stav „umím / problém“ a PDF s vypracováním.
Podrobný popis je v `docs/maturita-pomocnik.txt`.

## Struktura

- `frontend/` – React + Vite + TypeScript + shadcn/ui (šablona `satnaing/shadcn-admin`, MIT)
- `backend/` – Python + FastAPI + SQLAlchemy (PostgreSQL na produkci, SQLite lokálně)
- `Dockerfile` – build frontendu a backendu v jednom image
- `Zdroje/` – zdrojové DOCX se seznamy okruhů (pro import)

## Lokální vývoj

Backend (v `backend/`):

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
APP_PASSWORD=dev .venv/bin/uvicorn app.main:create_app --factory --reload --port 8000
.venv/bin/python -m scripts.seed ../Zdroje   # jednorázový import okruhů (idempotentní)
.venv/bin/python -m pytest                   # testy
```

Frontend (v `frontend/`):

```bash
pnpm install
pnpm dev        # http://localhost:5173, /api se proxy na port 8000
```

Lokálně se PDF ukládají do `backend/data/pdf`, data do `backend/data/app.db`.

## Nasazení na Heroku (Docker)

```bash
heroku create maturita-pomocnik
heroku stack:set container
heroku addons:create heroku-postgresql:essential-0
heroku config:set APP_PASSWORD='tvoje-heslo' SECRET_KEY="$(openssl rand -hex 32)"
heroku config:set R2_BUCKET=... R2_ENDPOINT=https://<account>.r2.cloudflarestorage.com \
  R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=...
git push heroku main
# jednorázový import z lokální složky Zdroje přímo do produkční databáze
cd backend && DATABASE_URL="$(heroku config:get DATABASE_URL -a maturita-pomocnik)" .venv/bin/python -m scripts.seed ../Zdroje
```

Heroku nemá trvalý disk, proto jsou PDF v Cloudflare R2. Bez nastavených R2 proměnných se
aplikace na produkci nespustí.

Na iPhonu otevři adresu aplikace v Safari a zvol „Sdílet → Přidat na plochu“.
