# ============================================================
# Harbinger - remediation_advisor.py
# Automated Database Remediation and Index Advisor Module
# Analyzes query fragility sweep results and produces actionable,
# DYNAMIC recommendations tailored to each specific sweep's findings.
# ============================================================

import re
from typing import List, Dict, Any


def _detect_scan_types(results: list) -> set:
    """
    Returns the set of scan type names found across all sweep results.
    Mirrors the frontend getCleanPlanName() priority logic.
    """
    found = set()
    for r in results:
        plan = r.get("plan_structure", "")
        if "Index Only Scan" in plan:
            found.add("Index-Only Scan")
        elif "Bitmap Heap Scan" in plan or "Bitmap Index Scan" in plan:
            found.add("Bitmap Scan")
        elif "Index Scan" in plan:
            found.add("Index Scan")
        if "Seq Scan" in plan or "Sequential Scan" in plan:
            found.add("Seq Scan")
    return found


def generate_remediations(sweep_summary: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Rule-based lab suggestions. Never apply changes or predict gains."""
    rows = sweep_summary["results"]
    ft = sweep_summary.get("ft_runtime")
    ptt = sweep_summary.get("ptt")
    transition = next((r for r in rows if r["selectivity_pct"] == ptt), None)
    note = "No plan transition was observed in the sampled range."
    if transition:
        scans = ", ".join(sorted(_detect_scan_types([transition]))) or "scan type unavailable"
        note = f"First observed plan change at {ptt}% ({scans})."
    seq = next((r["selectivity_pct"] for r in rows if "Seq Scan" in _detect_scan_types([r])), None)
    if seq is not None:
        note += f" First observed Seq Scan at {seq}%."

    advice = []

    def add(key, title, explanation, sql, analogy):
        advice.append(dict(id=key, title=title, badge="Lab check", badge_color="#34d399",
                           student_analogy=analogy,
                           rationale=note, simple_explanation=note + " " + explanation,
                           impact=explanation, sql=sql,
                           expected_gain="Unverified. Compare the same query and data before and after."))

    lab = (sweep_summary.get("target_table") == "harbinger_lab.orders"
           and sweep_summary.get("predicate_col", "status") == "status"
           and sweep_summary.get("predicate_val", "pending") == "pending")
    if lab and ft is not None:
        add("partial_index", "Test a partial index",
            "Indexing pending orders alone may reduce index size when few orders are pending.",
            "-- Disposable lab only. Repeat the sweep after adding the index.\n"
            "CREATE INDEX idx_orders_pending ON harbinger_lab.orders (status) WHERE status = 'pending';",
            "The 'Separate Shelf' Trick: Instead of making index cards for every notebook, only make cards for the 'Pending' ones. When few orders are pending, the index stays much smaller.")
    if lab and _detect_scan_types(rows) & {"Bitmap Scan", "Seq Scan"}:
        add("covering_index", "Check index coverage",
            "An index-only scan requires all referenced columns in the index. Check heap fetches and visibility.",
            "SELECT indexdef FROM pg_indexes WHERE schemaname = 'harbinger_lab' AND tablename = 'orders';",
            "The 'Summary Card' Trick: If the catalog card already lists the details your query asks for, PostgreSQL may skip opening the main table page—as long as visibility checks allow it.")
    if seq is not None:
        add("cost_tuning", "Review planner settings",
            "A sequential scan may be efficient for many matching rows. Check costs before changing settings.",
            "SHOW random_page_cost;",
            "The 'Map vs. Walk' Check: When most students are in one hall, walking down the aisle once can beat checking individual seat cards. Review PostgreSQL's cost settings before changing them.")
    if lab and seq is not None and ft is not None and ft <= 15:
        add("partitioning", "Evaluate partitioning in a separate lab",
            "Check whether pruning helps this workload. Measure write overhead before considering migration.",
            "SELECT status, count(*) FROM harbinger_lab.orders GROUP BY status;",
            "The 'Separate Notebooks' Idea: Putting 'Pending' and 'Completed' orders into separate folders can let queries open only the folder they need—though you should also test update overhead.")
    if not advice:
        add("monitor", "Compare repeated measurements",
            "Check latency and matching row counts across independent sweeps.",
            "SHOW server_version;",
            "The 'Regular Check-Up': Nothing changed unexpectedly in this tested range. Keep checking as table size and data distribution change over time.")
    return advice
