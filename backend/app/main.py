from pathlib import Path

from fastapi import FastAPI

STATIC_DIR = Path(__file__).parents[2] / "frontend" / "out"

app = FastAPI(title="Project Management MVP")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


app.frontend("/", directory=STATIC_DIR)
