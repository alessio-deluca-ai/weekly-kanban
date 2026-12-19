import secrets
from pathlib import Path

from fastapi import FastAPI
from starlette.middleware.sessions import SessionMiddleware

from app import auth

STATIC_DIR = Path(__file__).parents[2] / "frontend" / "out"

app = FastAPI(title="Project Management MVP")
# A new key on each start means a restart signs everyone out.
app.add_middleware(
    SessionMiddleware, secret_key=secrets.token_hex(32), same_site="strict"
)
app.include_router(auth.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


app.frontend("/", directory=STATIC_DIR)
