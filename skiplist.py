"""Skip List for storing Sudoku puzzle -> solution mappings.

Pure data structure module: zero dependencies on web/IO concerns.
"""

from __future__ import annotations

import random
from typing import Iterator


class Node:
    __slots__ = ("key", "value", "forward")

    def __init__(self, key, value, level: int):
        self.key = key
        self.value = value
        self.forward: list["Node | None"] = [None] * (level + 1)


class SkipList:
    MAX_LEVEL = 16
    P = 0.5

    def __init__(self):
        self.header = Node(key=None, value=None, level=self.MAX_LEVEL)
        self.level = 0
        self.size = 0

    def random_level(self) -> int:
        lvl = 0
        while random.random() < self.P and lvl < self.MAX_LEVEL:
            lvl += 1
        return lvl

    def insert(self, key: str, value: str) -> bool:
        """Returns True if a new node was created, False if an existing key was updated."""
        update = [None] * (self.MAX_LEVEL + 1)
        cur = self.header

        for i in range(self.level, -1, -1):
            while cur.forward[i] and cur.forward[i].key < key:
                cur = cur.forward[i]
            update[i] = cur

        cur = cur.forward[0]
        if cur and cur.key == key:
            cur.value = value
            return False

        lvl = self.random_level()
        if lvl > self.level:
            for i in range(self.level + 1, lvl + 1):
                update[i] = self.header
            self.level = lvl

        new_node = Node(key, value, lvl)
        for i in range(lvl + 1):
            new_node.forward[i] = update[i].forward[i]
            update[i].forward[i] = new_node

        self.size += 1
        return True

    def search(self, key: str) -> tuple[str | None, int]:
        cur = self.header
        comparisons = 0
        for i in range(self.level, -1, -1):
            while cur.forward[i] and cur.forward[i].key < key:
                comparisons += 1
                cur = cur.forward[i]
            comparisons += 1
        cur = cur.forward[0]
        if cur and cur.key == key:
            return cur.value, comparisons
        return None, comparisons

    def delete(self, key: str) -> bool:
        update = [None] * (self.MAX_LEVEL + 1)
        cur = self.header
        for i in range(self.level, -1, -1):
            while cur.forward[i] and cur.forward[i].key < key:
                cur = cur.forward[i]
            update[i] = cur

        cur = cur.forward[0]
        if not cur or cur.key != key:
            return False

        for i in range(self.level + 1):
            if update[i].forward[i] != cur:
                break
            update[i].forward[i] = cur.forward[i]

        while self.level > 0 and self.header.forward[self.level] is None:
            self.level -= 1

        self.size -= 1
        return True

    def search_trace(self, key: str) -> list[dict]:
        """Mirrors search() but records each step. Used by the animation tab."""
        steps: list[dict] = []
        cur = self.header
        comparisons = 0

        for i in range(self.level, -1, -1):
            while cur.forward[i] and cur.forward[i].key < key:
                comparisons += 1
                steps.append({
                    "level": i,
                    "current_key": cur.key,
                    "peek_key": cur.forward[i].key,
                    "action": "advance",
                    "comparisons": comparisons,
                })
                cur = cur.forward[i]
            comparisons += 1
            peek = cur.forward[i].key if cur.forward[i] else None
            steps.append({
                "level": i,
                "current_key": cur.key,
                "peek_key": peek,
                "action": "descend",
                "comparisons": comparisons,
            })

        nxt = cur.forward[0]
        if nxt and nxt.key == key:
            steps.append({
                "level": 0,
                "current_key": nxt.key,
                "peek_key": None,
                "action": "found",
                "comparisons": comparisons,
            })
        else:
            steps.append({
                "level": 0,
                "current_key": cur.key,
                "peek_key": nxt.key if nxt else None,
                "action": "miss",
                "comparisons": comparisons,
            })
        return steps

    def height_distribution(self) -> dict[int, int]:
        dist: dict[int, int] = {}
        cur = self.header.forward[0]
        while cur:
            h = len(cur.forward)
            dist[h] = dist.get(h, 0) + 1
            cur = cur.forward[0]
        return dist

    def iter_window(self, n: int, offset: int = 0) -> list[dict]:
        """Returns up to n nodes starting at offset, with their forward keys per level.

        Each entry: {key, level (0-indexed height = len(forward)-1), forward_keys: [key | None per level]}.
        """
        out: list[dict] = []
        cur = self.header.forward[0]
        skipped = 0
        while cur and skipped < offset:
            cur = cur.forward[0]
            skipped += 1
        while cur and len(out) < n:
            out.append({
                "key": cur.key,
                "level": len(cur.forward) - 1,
                "forward_keys": [f.key if f else None for f in cur.forward],
            })
            cur = cur.forward[0]
        return out

    def keys(self) -> Iterator[str]:
        cur = self.header.forward[0]
        while cur:
            yield cur.key
            cur = cur.forward[0]
