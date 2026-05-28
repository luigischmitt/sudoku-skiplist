"""REST endpoints for the Sudoku Skip List."""

from __future__ import annotations

import time
from datetime import datetime

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from server.benchmark import run_benchmark
from sudoku_io import parse_grid, validar_puzzle

router = APIRouter()


class InsertBody(BaseModel):
    key: str
    value: str


class BenchmarkBody(BaseModel):
    n: int = 5000


def _state():
    from server.main import state
    return state


@router.get("/stats")
def stats() -> dict:
    s = _state().skip
    return {
        "size": s.size,
        "level": s.level,
        "max_level": s.MAX_LEVEL,
        "height_distribution": s.height_distribution(),
    }


@router.get("/search")
def search(key: str = Query(..., min_length=1)) -> dict:
    if not validar_puzzle(key):
        raise HTTPException(400, "key must be 81 digits")
    st = _state()
    t0 = time.perf_counter()
    sol, comps = st.skip.search(key)
    elapsed_us = (time.perf_counter() - t0) * 1e6

    record = {
        "key": key,
        "found": sol is not None,
        "elapsed_us": elapsed_us,
        "comparisons": comps,
        "ts": datetime.utcnow().isoformat() + "Z",
    }
    st.history.appendleft(record)

    return {
        "found": sol is not None,
        "solution": sol,
        "puzzle_grid": parse_grid(key),
        "solution_grid": parse_grid(sol) if sol else None,
        "comparisons": comps,
        "elapsed_us": elapsed_us,
    }


@router.post("/insert")
def insert(body: InsertBody) -> dict:
    if not validar_puzzle(body.key):
        raise HTTPException(400, "key must be 81 digits")
    if not validar_puzzle(body.value):
        raise HTTPException(400, "value must be 81 digits")
    was_new = _state().skip.insert(body.key, body.value)
    return {"ok": True, "was_update": not was_new}


@router.delete("/delete")
def delete(key: str = Query(..., min_length=1)) -> dict:
    if not validar_puzzle(key):
        raise HTTPException(400, "key must be 81 digits")
    ok = _state().skip.delete(key)
    return {"ok": ok}


@router.get("/history")
def history() -> list[dict]:
    return list(_state().history)


@router.get("/structure")
def structure(n: int = Query(30, ge=1, le=200), offset: int = Query(0, ge=0)) -> list[dict]:
    return _state().skip.iter_window(n=n, offset=offset)


@router.post("/benchmark")
def benchmark(body: BenchmarkBody) -> dict:
    s = _state().skip
    if s.size == 0:
        raise HTTPException(400, "skiplist is empty — load CSV first")
    n = max(1, min(body.n, s.size))
    sample: list[tuple[str, str]] = []
    cur = s.header.forward[0]
    while cur and len(sample) < n:
        sample.append((cur.key, cur.value))
        cur = cur.forward[0]
    return run_benchmark(sample, n_searches=min(200, n))


@router.get("/search/trace")
def search_trace(key: str = Query(..., min_length=1)) -> dict:
    if not validar_puzzle(key):
        raise HTTPException(400, "key must be 81 digits")
    s = _state().skip
    steps = s.search_trace(key)
    return {"key": key, "steps": steps}
