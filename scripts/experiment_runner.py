"""Measure one state on the connection that owns its temporary table."""
import json
from config.db_config import PREDICATE_VAL

PLAN_KEYS = ("Node Type", "Relation Name", "Index Name", "Join Type", "Strategy",
             "Scan Direction", "Parallel Aware", "Parent Relationship", "Alias",
             "Sort Key", "Group Key", "Workers Planned")


def structure(node):
    result = {key: node[key] for key in PLAN_KEYS if key in node}
    if node.get("Plans"):
        result["Plans"] = [structure(child) for child in node["Plans"]]
    return result


def run_benchmark(conn, query, n_runs):
    times, plans = [], []
    with conn.cursor() as cur:
        for i in range(n_runs + 1):
            cur.execute("EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, FORMAT JSON) " + query,
                        {"val": PREDICATE_VAL})
            report = cur.fetchone()[0][0]
            if i:  # discard one warm-up per state
                times.append(report["Execution Time"])
                plans.append(json.dumps(structure(report["Plan"]), sort_keys=True))
    return times, plans
