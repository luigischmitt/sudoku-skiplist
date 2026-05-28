"""FastAPI app: loads CSV on startup, mounts API and static frontend."""

from __future__ import annotations

import os
from collections import deque
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from skiplist import SkipList
from sudoku_io import ler_sudokus

load_dotenv()

ROOT = Path(__file__).resolve().parent.parent
STATIC_DIR = ROOT / "server" / "static"

CSV_PATH = os.environ.get("SUDOKU_CSV_PATH", "data/sudoku.csv")
LOAD_LIMIT = int(os.environ.get("LOAD_LIMIT", "10000"))

app = FastAPI(title="Sudoku Skip List")


class State:
    skip: SkipList
    history: deque
    load_limit: int
    csv_path: str


state = State()
state.skip = SkipList()
state.history = deque(maxlen=50)
state.load_limit = LOAD_LIMIT
state.csv_path = CSV_PATH


@app.on_event("startup")
def startup() -> None:
    csv_full = CSV_PATH if os.path.isabs(CSV_PATH) else str(ROOT / CSV_PATH)
    if not os.path.exists(csv_full):
        print(f"[warn] CSV not found at {csv_full} — starting empty")
        return
    print(f"[boot] loading up to {LOAD_LIMIT} sudokus from {csv_full}")
    count = 0
    for puzzle, solution in ler_sudokus(csv_full, limite=LOAD_LIMIT):
        state.skip.insert(puzzle, solution)
        count += 1
    print(f"[boot] loaded {count} sudokus, skiplist level={state.skip.level}")


from server.api import router  # noqa: E402

app.include_router(router, prefix="/api")

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/")
def index() -> FileResponse:
    return FileResponse(str(STATIC_DIR / "index.html"))
