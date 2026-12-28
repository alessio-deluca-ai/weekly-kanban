import secrets
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from starlette.middleware.sessions import SessionMiddleware

from app import auth, board, chat, db, google_calendar, linear, plan

STATIC_DIR = Path(__file__).parents[2] / "frontend" / "out"


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    db.create_tables()
    db.ensure_user(auth.USERNAME)
    yield


app = FastAPI(title="Project Management MVP", lifespan=lifespan)
# A new key on each start means a restart signs everyone out.
app.add_middleware(
    SessionMiddleware, secret_key=secrets.token_hex(32), same_site="strict"
)
app.include_router(auth.router)
app.include_router(board.router)
app.include_router(chat.router)
app.include_router(linear.router)
app.include_router(google_calendar.router)
app.include_router(plan.router)


@app.exception_handler(OverflowError)
def id_too_big(request: Request, error: OverflowError) -> JSONResponse:
    """SQLite cannot hold an id this big, so no such board exists."""
    return JSONResponse({"detail": board.NOT_FOUND.detail}, status_code=404)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


app.frontend("/", directory=STATIC_DIR)
