"""IO and formatting helpers for Sudoku data."""

from __future__ import annotations

import csv
from typing import Iterator


def ler_sudokus(caminho: str, limite: int | None = None) -> Iterator[tuple[str, str]]:
    """Yields (puzzle, solution) pairs from a CSV. Skips header. Streams line-by-line."""
    with open(caminho, newline="", encoding="utf-8") as f:
        leitor = csv.reader(f)
        next(leitor, None)
        for i, linha in enumerate(leitor):
            if limite is not None and i >= limite:
                break
            if len(linha) >= 2:
                yield linha[0].strip(), linha[1].strip()


def validar_puzzle(s: str) -> bool:
    return isinstance(s, str) and len(s) == 81 and all(c.isdigit() for c in s)


def parse_grid(s: str) -> list[list[int]]:
    """81-char string -> 9x9 nested list of ints (0 = empty)."""
    if not validar_puzzle(s):
        raise ValueError("puzzle must be exactly 81 digits")
    return [[int(s[r * 9 + c]) for c in range(9)] for r in range(9)]
