import unittest
from unittest.mock import MagicMock, patch

from scripts import harbinger_engine as engine
from scripts.experiment_runner import run_benchmark
from scripts.remediation_advisor import generate_remediations
from scripts.result_analyzer import analyze_state


class SweepTests(unittest.TestCase):
    def test_boundary(self):
        self.assertFalse(analyze_state([1.9996], "A", 1, "A", 2)["is_perf_regression"])
        self.assertTrue(analyze_state([2], "A", 1, "A", 2)["is_perf_regression"])

    def test_invalid_settings_before_connection(self):
        with patch.object(engine, "get_connection") as connect:
            for levels, runs in [([], 2), ([5, 5], 2), ([5, 101], 2), ([1, 2], 0)]:
                with self.assertRaises(ValueError):
                    engine.run_full_sweep(2, False, levels, runs)
            connect.assert_not_called()

    def test_warmup_and_plan_metadata(self):
        conn = MagicMock()
        cur = conn.cursor.return_value.__enter__.return_value
        cur.fetchone.side_effect = [([{"Execution Time": t, "Plan": {
            "Node Type": "Seq Scan", "Rows Removed by Filter": t}}],) for t in (90, 2, 3)]
        times, plans = run_benchmark(conn, "SELECT 1", 2)
        self.assertEqual(times, [2, 3])
        self.assertEqual(plans[0], plans[1])

    def test_failure_closes_private_session(self):
        with patch.object(engine, "get_connection") as connect, \
             patch.object(engine, "prepare_copy", side_effect=RuntimeError):
            with self.assertRaises(RuntimeError):
                engine.run_full_sweep(2, False, [1, 2], 2)
            connect.return_value.close.assert_called_once()

    def test_bitmap_before_sequential(self):
        rows = [{"selectivity_pct": level, "plan_structure": plan} for level, plan in
                [(10, "Index Scan"), (15, "Bitmap Heap Scan"), (75, "Seq Scan")]]
        advice = generate_remediations({"results": rows, "ptt": 15, "ft_runtime": 15})
        self.assertIn("15% (Bitmap Scan)", advice[0]["rationale"])
        self.assertIn("Seq Scan at 75%", advice[0]["rationale"])
