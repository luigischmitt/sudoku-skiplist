"""Tests for skiplist.py — port of notebook Cell 14 plus edge cases."""

import random

import pytest

from skiplist import SkipList


def test_basic_insert_and_search():
    sl = SkipList()
    sl.insert("aaa", "1")
    sl.insert("ccc", "3")
    sl.insert("bbb", "2")

    v, _ = sl.search("bbb")
    assert v == "2"
    assert sl.size == 3


def test_search_missing_returns_none():
    sl = SkipList()
    sl.insert("aaa", "1")
    v, _ = sl.search("zzz")
    assert v is None


def test_duplicate_insert_updates_value():
    sl = SkipList()
    sl.insert("bbb", "old")
    was_new = sl.insert("bbb", "new")
    assert was_new is False
    v, _ = sl.search("bbb")
    assert v == "new"
    assert sl.size == 1


def test_delete_existing():
    sl = SkipList()
    sl.insert("a", "1")
    sl.insert("b", "2")
    assert sl.delete("a") is True
    v, _ = sl.search("a")
    assert v is None
    assert sl.size == 1


def test_delete_missing_returns_false():
    sl = SkipList()
    sl.insert("a", "1")
    assert sl.delete("xxx") is False


def test_keys_remain_sorted():
    sl = SkipList()
    keys = ["delta", "alpha", "charlie", "bravo", "echo"]
    for k in keys:
        sl.insert(k, k.upper())
    assert list(sl.keys()) == sorted(keys)


def test_empty_skiplist():
    sl = SkipList()
    assert sl.size == 0
    assert sl.level == 0
    v, comps = sl.search("anything")
    assert v is None
    assert comps >= 0
    assert sl.delete("anything") is False
    assert list(sl.keys()) == []


def test_many_random_inserts_keep_sorted():
    random.seed(42)
    sl = SkipList()
    keys = [f"{random.randint(0, 10**9):09d}" for _ in range(500)]
    unique_keys = list(set(keys))
    for k in unique_keys:
        sl.insert(k, "v")
    assert sl.size == len(unique_keys)
    assert list(sl.keys()) == sorted(unique_keys)


def test_search_trace_matches_search():
    sl = SkipList()
    for k in ["aaa", "bbb", "ccc", "ddd"]:
        sl.insert(k, k.upper())

    steps = sl.search_trace("ccc")
    assert steps[-1]["action"] == "found"

    steps_miss = sl.search_trace("zzz")
    assert steps_miss[-1]["action"] == "miss"


def test_height_distribution_sums_to_size():
    random.seed(7)
    sl = SkipList()
    for i in range(200):
        sl.insert(f"{i:05d}", "v")
    dist = sl.height_distribution()
    assert sum(dist.values()) == sl.size == 200


def test_iter_window():
    sl = SkipList()
    for k in ["a", "b", "c", "d", "e"]:
        sl.insert(k, k.upper())
    window = sl.iter_window(n=3, offset=1)
    assert [w["key"] for w in window] == ["b", "c", "d"]
    for w in window:
        assert len(w["forward_keys"]) == w["level"] + 1
