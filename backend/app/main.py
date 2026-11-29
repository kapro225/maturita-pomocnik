from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse, JSONResponse
from starlette.middleware.sessions import SessionMiddleware

from app.api import router
from app.config import Settings, load_settings
from app.db import make_session_factory
from app.storage import make_storage


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    app = FastAPI(title="Maturitní pomocník")
    app.state.settings = settings
    app.state.session_factory = make_session_factory(settings.database_url)
    app.state.storage = make_storage(settings)

    app.add_middleware(
        SessionMiddleware,
        secret_key=settings.secret_key,
        same_site="lax",
        https_only=settings.database_url.startswith("postgresql"),
        max_age=60 * 60 * 24 * 30,
    )
    app.include_router(router)

    if settings.frontend_dir and Path(settings.frontend_dir).is_dir():
        root = Path(settings.frontend_dir).resolve()

        @app.get("/{path:path}", include_in_schema=False)
        def spa(path: str):
            if path.startswith("api/"):
                return JSONResponse({"detail": "Not Found"}, status_code=404)
            candidate = (root / path).resolve()
            if path and candidate.is_file() and root in candidate.parents:
                return FileResponse(candidate)
            return FileResponse(root / "index.html")

    return app
