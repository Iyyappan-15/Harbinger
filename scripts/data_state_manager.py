# ============================================================
# Harbinger — data_state_manager.py
# Sets the table to an exact selectivity percentage
# and refreshes PostgreSQL statistics.
# ============================================================

import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from config.db_config import (
    TARGET_TABLE, PREDICATE_COL, PREDICATE_VAL,
    ORDER_COL
)
from scripts.db_connector import get_connection


def prepare_copy(conn):
    """Only the session-private copy receives writes. Source SQL is trusted config."""
    import re
    from config.db_config import BENCHMARK_QUERY
    from psycopg2 import sql

    query, replacements = re.subn(
        rf"(?<![\w.]){re.escape(TARGET_TABLE)}(?![\w.])",
        "pg_temp.harbinger_sample", BENCHMARK_QUERY.strip())
    if not replacements or not query.lower().startswith("select") or ";" in query.rstrip(";"):
        raise ValueError("Expected one SELECT referencing the configured target table")
    source = sql.Identifier(*TARGET_TABLE.split("."))
    with conn.cursor() as cur:
        cur.execute(sql.SQL("CREATE TEMP TABLE harbinger_sample (LIKE {} INCLUDING INDEXES)").format(source))
        cur.execute(sql.SQL("INSERT INTO pg_temp.harbinger_sample SELECT * FROM {}").format(source))
        total = cur.rowcount
        if not total:
            raise ValueError("The benchmark table is empty")
    return total, query


def set_selectivity(conn, target_pct, total):
    from psycopg2 import sql
    column = sql.Identifier(PREDICATE_COL)
    count = int(total * target_pct / 100)
    other = "completed" if PREDICATE_VAL != "completed" else "pending"
    with conn.cursor() as cur:
        cur.execute(sql.SQL("UPDATE pg_temp.harbinger_sample SET {} = %s").format(column), (other,))
        cur.execute(sql.SQL("""
            UPDATE pg_temp.harbinger_sample SET {} = %s WHERE ctid IN (
                SELECT ctid FROM pg_temp.harbinger_sample ORDER BY {}, ctid LIMIT %s
            )
        """).format(column, sql.Identifier(ORDER_COL)), (PREDICATE_VAL, count))
        if cur.rowcount != count:
            raise ValueError("Unexpected sample size")
        cur.execute("VACUUM (ANALYZE) pg_temp.harbinger_sample")
    return count


def verify_state(verbose: bool = True) -> dict:
    """Return current row distribution as a dict."""
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"""
                SELECT {PREDICATE_COL}, COUNT(*) as cnt
                FROM {TARGET_TABLE}
                GROUP BY {PREDICATE_COL}
                ORDER BY {PREDICATE_COL}
                """
            )
            rows = cur.fetchall()
        result = {row[0]: row[1] for row in rows}
        if verbose:
            for status, cnt in result.items():
                print(f"  {status}: {cnt:,} ({cnt/sum(result.values())*100:.1f}%)")
        return result
    finally:
        conn.close()


if __name__ == "__main__":
    print("Current table state:")
    verify_state()
