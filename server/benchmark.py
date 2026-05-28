"""Benchmark: dict vs SkipList vs list. Ports notebook Cell 13."""

from __future__ import annotations

import random
import time

from skiplist import SkipList


def run_benchmark(dataset: list[tuple[str, str]], n_searches: int = 200) -> dict:
    """Compares insertion and search across dict, SkipList, and a linear list.

    `dataset` is a pre-loaded list of (key, value) pairs. We use the same data
    for all three structures so the comparison is fair.
    """
    n = len(dataset)
    if n == 0:
        raise ValueError("dataset is empty")

    d: dict[str, str] = {}
    lst: list[tuple[str, str]] = []
    sl = SkipList()

    t0 = time.perf_counter()
    for k, v in dataset:
        d[k] = v
    t_dict_ins = time.perf_counter() - t0

    t0 = time.perf_counter()
    for k, v in dataset:
        lst.append((k, v))
    t_list_ins = time.perf_counter() - t0

    t0 = time.perf_counter()
    for k, v in dataset:
        sl.insert(k, v)
    t_skip_ins = time.perf_counter() - t0

    sample_size = min(n_searches, n)
    targets = [dataset[i][0] for i in random.sample(range(n), sample_size)]

    t0 = time.perf_counter()
    for k in targets:
        _ = d.get(k)
    t_dict_search = time.perf_counter() - t0

    t0 = time.perf_counter()
    for k in targets:
        for q, _ in lst:
            if q == k:
                break
    t_list_search = time.perf_counter() - t0

    total_comps = 0
    t0 = time.perf_counter()
    for k in targets:
        _, c = sl.search(k)
        total_comps += c
    t_skip_search = time.perf_counter() - t0

    return {
        "n": n,
        "n_searches": sample_size,
        "dict": {
            "insert_ms": t_dict_ins * 1000,
            "search_ms": t_dict_search * 1000,
        },
        "skiplist": {
            "insert_ms": t_skip_ins * 1000,
            "search_ms": t_skip_search * 1000,
            "avg_comparisons": total_comps / sample_size,
            "level": sl.level,
            "max_level": sl.MAX_LEVEL,
        },
        "list": {
            "insert_ms": t_list_ins * 1000,
            "search_ms": t_list_search * 1000,
        },
        "log2_n": (n).bit_length(),
    }
