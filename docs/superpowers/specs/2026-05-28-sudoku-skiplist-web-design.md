# Sudoku Skip List — Web Interface Design

**Status:** Approved by user, implementation starting immediately.
**Context:** Originally a single Jupyter notebook for the Estrutura de Dados II course (Skip List from scratch storing puzzle→solution). The notebook is being retired in favor of a Python project + web interface.

## Goals

- Replace the terminal `loop_menu` from the notebook with a web UI.
- Make the project easier to demonstrate (visual Skip List, animated search, benchmark charts).
- Keep the Skip List implementation 100% from-scratch (no external structure libs).
- Drop the embedded Kaggle download (and the leaked API key) — CSV lives locally.

## Non-goals

- No multi-user persistence: state is in-process memory, lost on restart.
- No authentication, no deployment story (runs locally for demos).
- No notebook output. The `.ipynb` is replaced entirely.

## Stack

- Backend: FastAPI + uvicorn.
- Frontend: HTML + CSS + vanilla JS (no build step, no framework).
- Tests: pytest.
- Theme: light/dashboard modern.

## Repository layout

```
sudoku-skiplist/
├── skiplist.py               # Node, SkipList, insert/search/delete + search_trace
├── sudoku_io.py              # ler_sudokus, validar_puzzle, formatar utilities
├── server/
│   ├── __init__.py
│   ├── main.py               # FastAPI app, startup loads CSV, serves /static
│   ├── api.py                # REST endpoints
│   └── benchmark.py          # dict / SkipList / list comparison logic
├── server/static/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── tests/
│   └── test_skiplist.py      # pytest, replaces notebook Cell 14
├── data/
│   └── sudoku.csv            # gitignored
├── .env.example
├── .gitignore
├── requirements.txt
├── README.md                 # didactic content from the notebook markdown
└── run.sh
```

## Module: `skiplist.py`

Pure data-structure module, zero web/notebook deps.

```python
class Node:
    key: str
    value: str
    forward: list[Node | None]   # length = level + 1

class SkipList:
    MAX_LEVEL = 16
    P = 0.5
    header: Node    # sentinel
    level: int      # highest in-use level
    size: int

    def random_level(self) -> int
    def insert(self, key: str, value: str) -> bool   # True if new, False if updated
    def search(self, key: str) -> tuple[str | None, int]   # (value, comparisons)
    def delete(self, key: str) -> bool
    def search_trace(self, key: str) -> list[Step]   # for the animation tab
    def height_distribution(self) -> dict[int, int]  # level -> count
    def iter_window(self, n: int, offset: int) -> list[Node]   # for /api/structure
```

`Step` is a dict: `{level, current_key, peek_key, action: "advance"|"descend"|"found"|"miss", comparisons_so_far}`.

## Module: `sudoku_io.py`

```python
def ler_sudokus(path: str, limite: int | None = None) -> Iterator[tuple[str, str]]
def validar_puzzle(s: str) -> bool   # 81 chars, digits 0-9
def parse_grid(s: str) -> list[list[int]]   # 9x9 nested list (for HTML rendering)
```

## Server

`server/main.py`:
- On startup, reads `SUDOKU_CSV_PATH` (default `data/sudoku.csv`) and `LOAD_LIMIT` (default `10000`) from env.
- Builds a global `SkipList` instance, loads up to `LOAD_LIMIT` puzzles.
- Mounts `/static` and serves `index.html` at `/`.
- Holds an in-memory history list (last 50 searches).

`server/api.py` endpoints:

| Method | Path | Returns |
|---|---|---|
| GET  | `/api/stats`            | `{size, level, max_level, height_distribution}` |
| GET  | `/api/search?key=`      | `{found, solution, comparisons, elapsed_us}` |
| POST | `/api/insert`           | body `{key, value}` → `{ok, was_update}` |
| DELETE | `/api/delete?key=`    | `{ok}` |
| GET  | `/api/history`          | last 50 search records |
| GET  | `/api/structure?n=&offset=` | `[{key, level, forward_keys}]` |
| POST | `/api/benchmark`        | body `{n}` → `{dict:{ins,search}, skip:{...}, list:{...}, comps_avg}` |
| GET  | `/api/search/trace?key=` | list of `Step` |

`server/benchmark.py`: ports notebook Cell 13 into a function `run_benchmark(n: int) -> dict`.

## Frontend

Single `index.html` with a tab nav. Tabs:

1. **Buscar** — input for 81-digit puzzle, on submit shows two 9×9 grids (puzzle and solution), elapsed µs, comparisons count.
2. **Manipular** — two forms: insert (puzzle + solution) and delete (puzzle), both with toast feedback.
3. **Estatísticas** — `size`, `level`, `MAX_LEVEL` cards; bar chart of height distribution; recent history table.
4. **Estrutura** — SVG of first N nodes (slider 10–50). Each node = vertical column of squares (one per level). Horizontal lines connect level-i squares of consecutive nodes (read from `forward_keys[i]`).
5. **Benchmark** — slider N (1k/5k/10k), button "Rodar". Shows two bar charts: insertion time and search time, three bars each (dict / SkipList / list). Plus the comparison count vs. log₂(N).
6. **Animação** — input puzzle, button "Buscar". Reuses the SVG layout including the target node; a marker pulses through the path returned by `/api/search/trace`. Side panel shows current step description and running comparisons count. Speed slider.

Rendering for the SVG (Estrutura + Animação) is pure JS; no external chart lib needed (bar charts in tabs 3 and 5 are also drawn with SVG/Canvas).

## Tests (`tests/test_skiplist.py`)

Pytest port of notebook Cell 14, plus:

- Empty SkipList: search/delete on empty.
- Insert maintains sorted order over many random keys.
- `search_trace` last step is `found` or `miss` and matches `search` result.
- `height_distribution` sums to `size`.

## Configuration

`.env.example`:
```
SUDOKU_CSV_PATH=data/sudoku.csv
LOAD_LIMIT=10000
```

`.gitignore`: `data/`, `__pycache__/`, `.env`, `.venv/`, `*.pyc`.

`requirements.txt`: `fastapi`, `uvicorn[standard]`, `python-dotenv`, `pytest`.

`run.sh`: `uvicorn server.main:app --reload --port 8000`.

## Migration mapping (notebook → project)

| Notebook cell | Destination |
|---|---|
| Markdown intro / Skip List explanation | `README.md` |
| Cell 2 imports + Kaggle download + leaked API key | Removed; replaced by `data/sudoku.csv` |
| Cells 3–8 (Node, SkipList, insert/search/delete) | `skiplist.py` |
| Cell 9 (`ler_sudokus`) and Cell 12 (`imprimir_sudoku`) | `sudoku_io.py` |
| Cell 10 (loading) | `server/main.py` startup hook |
| Cell 11 (`loop_menu`) | Deleted, replaced by web UI |
| Cell 13 (benchmark) | `server/benchmark.py` + `/api/benchmark` |
| Cell 14 (tests) | `tests/test_skiplist.py` |
