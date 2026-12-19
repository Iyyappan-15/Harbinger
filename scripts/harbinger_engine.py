# ============================================================
# Harbinger — harbinger_engine.py
# The core orchestrator that conducts selectivity sweeps,
# parses thresholds, and outputs query fragility reports.
# ============================================================

import sys
import os
import math
from contextlib import closing
from statistics import multimode
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from config.db_config import (
    SELECTIVITY_LEVELS, RUNS_PER_STATE, REGRESSION_THRESHOLD,
    TARGET_TABLE, BENCHMARK_QUERY, PREDICATE_COL, PREDICATE_VAL, ORDER_COL
)
from scripts.db_connector import get_connection
from scripts.data_state_manager import set_selectivity, prepare_copy
from scripts.experiment_runner import run_benchmark
from scripts.result_analyzer import analyze_state, classify_risk
from scripts.remediation_advisor import generate_remediations


def run_full_sweep(regression_threshold: float = REGRESSION_THRESHOLD, verbose: bool = True, selectivity_levels: list = None, runs_per_state: int = None) -> dict:
    levels = sorted(SELECTIVITY_LEVELS if selectivity_levels is None else selectivity_levels)
    runs = RUNS_PER_STATE if runs_per_state is None else runs_per_state
    if (len(levels) < 2 or len(set(levels)) != len(levels)
            or any(type(x) is not int or not 0 <= x <= 100 for x in levels)):
        raise ValueError("Choose at least two distinct integer levels from 0 to 100")
    if type(runs) is not int or not 1 <= runs <= 100:
        raise ValueError("Choose 1 to 100 measured runs per state")
    if not math.isfinite(regression_threshold) or regression_threshold <= 1:
        raise ValueError("Slowdown threshold must be finite and greater than 1")

    rows = []
    baseline = baseline_plan = None
    with closing(get_connection()) as conn:
        conn_version = conn.server_version
        total, query = prepare_copy(conn)
        for level in levels:
            count = set_selectivity(conn, level, total)
            times, plans = run_benchmark(conn, query, runs)
            # Most frequent structure, breaking ties by proximity to median runtime.
            modes = multimode(plans)
            ordered = sorted(range(runs), key=times.__getitem__)
            middle = (runs - 1) / 2
            plan = min((abs(i - middle), plans[j]) for i, j in enumerate(ordered)
                       if plans[j] in modes)[1]
            analysis = analyze_state(times, plan, baseline, baseline_plan, regression_threshold)
            if baseline is None:
                baseline, baseline_plan = analysis["median"], plan
                if baseline <= 0:
                    raise ValueError("Baseline runtime must be positive")
            rows.append({
                "selectivity_pct": level, "matching_rows": count,
                "median_ms": analysis["median"], "slowdown": analysis["slowdown"],
                "is_perf_regression": analysis["is_perf_regression"],
                "is_plan_transition": analysis["is_plan_transition"],
                "plan_structure": plan, "all_plans": plans, "all_times": times,
            })
            if verbose:
                print(f"{level}%: {analysis['median']:.3f} ms ({analysis['slowdown']:.3f}x)")

    ft = next((r["selectivity_pct"] for r in rows if r["is_perf_regression"]), None)
    ptt = next((r["selectivity_pct"] for r in rows if r["is_plan_transition"]), None)
    summary = {
        "target_table": TARGET_TABLE, "benchmark_query": BENCHMARK_QUERY.strip(),
        "threshold": regression_threshold, "levels": levels, "runs_per_state": runs,
        "warmup_runs": 1, "total_rows": total, "predicate_col": PREDICATE_COL,
        "predicate_val": PREDICATE_VAL, "order_col": ORDER_COL,
        "postgres_version": conn_version, "sample_type": "temporary copy",
        "baseline_median_ms": baseline, "ft_runtime": ft, "ptt": ptt,
        "risk_classification": classify_risk(ft), "results": rows,
    }
    remediations = generate_remediations(summary)
    summary["remediations"] = remediations

    if verbose:
        print_final_summary_report(summary)

    return summary


def print_final_summary_report(summary: dict):
    """Prints a beautiful markdown-friendly terminal summary report."""
    print("\n" + "=" * 60)
    print("HARBINGER QUERY FRAGILITY REPORT")
    print("=" * 60)
    print(f"Target Table: {summary['target_table']}")
    print(f"Baseline Median: {summary['baseline_median_ms']:.3f} ms")
    print("-" * 60)

    print("PERFORMANCE FRAGILITY")
    if summary["ft_runtime"] is not None:
        print(f"  FT_runtime:   {summary['ft_runtime']}% selectivity")
        print(f"  Risk Status:  {summary['risk_classification']}")
    else:
        print("  FT_runtime:   None (No performance regression detected)")
        print(f"  Risk Status:  Low Risk")

    print("\nPLAN TRANSITION FRAGILITY")
    if summary["ptt"] is not None:
        print(f"  PTT:          {summary['ptt']}% selectivity")
    else:
        print("  PTT:          None (Execution plan remained stable)")

    print("\nKEY FINDING:")
    ft = summary["ft_runtime"]
    pt = summary["ptt"]

    if ft is not None and pt is not None:
        if ft < pt:
            print(f"  Performance degradation occurs BEFORE execution plan transition.")
            print(f"  FT_runtime = {ft}%  <  PTT = {pt}%")
        elif ft > pt:
            print(f"  Execution plan transition occurs BEFORE performance degradation.")
            print(f"  PTT = {pt}%  <  FT_runtime = {ft}%")
        else:
            print(f"  Performance degradation and plan transition were first observed together at {ft}%.")
    elif ft is not None and pt is None:
        print(f"  Performance degradation occurs WITHOUT any execution plan transition (Case B).")
        print(f"  FT_runtime = {ft}% | PTT = None")
    elif ft is None and pt is not None:
        print(f"  Execution plan transition occurs WITHOUT performance regression (Case C).")
        print(f"  PTT = {pt}% | FT_runtime = None")
    else:
        print("  No fragility detected within the tested drift range (Case D).")

    if "remediations" in summary and summary["remediations"]:
        print("\nAUTOMATED REMEDIATION & INDEX ADVICE:")
        for r in summary["remediations"]:
            print(f"  * [{r['badge']}] {r['title']}: {r['expected_gain']}")

    print("=" * 60 + "\n")


if __name__ == "__main__":
    run_full_sweep(verbose=True)
