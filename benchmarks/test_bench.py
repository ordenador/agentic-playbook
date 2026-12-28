#!/usr/bin/env python3
"""Unit tests for benchmarks/bench.py and data/benchmarks.json consistency."""

from __future__ import annotations

import contextlib
import html
import importlib.util
import io
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
BENCH_PATH = HERE / "bench.py"
EXAMPLE_SPEC_PATH = HERE / "task-spec.example.json"
DATA_JSON_PATH = ROOT / "data" / "benchmarks.json"

spec = importlib.util.spec_from_file_location("suite_a_bench", BENCH_PATH)
assert spec and spec.loader
bench = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bench)


class BenchTests(unittest.TestCase):
    def test_01_validate_spec_example_and_reject_cycle_or_unsafe_path(self) -> None:
        raw_spec = json.loads(EXAMPLE_SPEC_PATH.read_text(encoding="utf-8"))
        summaries = bench.validate_spec_data(raw_spec)
        self.assertEqual(len(summaries), 3)
        by_id = {s["id"]: s for s in summaries}
        self.assertEqual(by_id["proj-alpha-sep-01"]["selected_mode"], "subagent-fanout")
        self.assertEqual(by_id["proj-beta-dag-02"]["selected_mode"], "workflow-dag")
        self.assertEqual(by_id["proj-beta-dag-02"]["effective_wave_count"], 2)
        self.assertEqual(by_id["proj-gamma-coupled-03"]["selected_mode"], "single-agent")

        # The template people copy must not trigger the router's own warning.
        router = bench._load_dag_router()
        for task in raw_spec["tasks"]:
            with self.subTest(task=task["id"]):
                self.assertEqual(router.route_plan(task["dag_plan"])["missing_verify"], [])

        cyclic_spec = json.loads(json.dumps(raw_spec))
        cyclic_spec["tasks"][0]["dag_plan"]["tasks"][0]["depends_on"] = ["frontend_formatter"]
        cyclic_spec["tasks"][0]["dag_plan"]["tasks"][1]["depends_on"] = ["backend_adapter"]
        with self.assertRaises(ValueError):
            bench.validate_spec_data(cyclic_spec)

        unsafe_spec = json.loads(json.dumps(raw_spec))
        unsafe_spec["tasks"][0]["project_alias"] = "/" + "Users/private/repo"
        with self.assertRaises(ValueError):
            bench.validate_spec_data(unsafe_spec)

    def test_02_plan_schedule_alternates_arms_and_flips_per_task(self) -> None:
        raw_spec = json.loads(EXAMPLE_SPEC_PATH.read_text(encoding="utf-8"))
        schedule = bench.build_schedule(raw_spec, repeats=3, arms=["single", "dag-efficient"])
        self.assertEqual(len(schedule), 18)

        task0_arms = [s["arm"] for s in schedule if s["task_id"] == "proj-alpha-sep-01"]
        task1_arms = [s["arm"] for s in schedule if s["task_id"] == "proj-beta-dag-02"]
        task2_arms = [s["arm"] for s in schedule if s["task_id"] == "proj-gamma-coupled-03"]

        single_first, dag_first = ["single", "dag-efficient"], ["dag-efficient", "single"]
        self.assertEqual(task0_arms, single_first + dag_first + single_first)
        self.assertEqual(task1_arms, dag_first + single_first + dag_first)
        self.assertEqual(task2_arms, task0_arms)

        # With more arms, each one gets to run first.
        arms = ["single", "dag-efficient", "dag-speed"]
        schedule = bench.build_schedule(raw_spec, repeats=3, arms=arms)
        first = [s["arm"] for s in schedule if s["task_id"] == "proj-alpha-sep-01"][::3]
        self.assertEqual(sorted(first), sorted(arms))

    def test_03_record_validation_and_jsonl_append(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_jsonl = pathlib.Path(tmp) / "runs.jsonl"
            proc = subprocess.run(
                [
                    sys.executable,
                    "-B",
                    str(BENCH_PATH),
                    "record",
                    "--out",
                    str(out_jsonl),
                    "--task-id",
                    "t-1",
                    "--project-alias",
                    "proj-1",
                    "--stack",
                    "python",
                    "--category",
                    "separable",
                    "--arm",
                    "single",
                    "--repeat",
                    "1",
                    "--wall-seconds",
                    "40.5",
                    "--tokens-total",
                    "12000",
                    "--cost-usd",
                    "0.25",
                    "--tests-passed",
                    "10",
                    "--tests-total",
                    "10",
                    "--limiter",
                    "llm_latency",
                ],
                text=True,
                capture_output=True,
                check=True,
            )
            self.assertIn("Recorded t-1", proc.stdout)
            lines = out_jsonl.read_text(encoding="utf-8").splitlines()
            self.assertEqual(len(lines), 1)
            row = json.loads(lines[0])
            self.assertTrue(row["passed"])
            self.assertEqual(row["wall_seconds"], 40.5)

            bad_tests = subprocess.run(
                [
                    sys.executable,
                    "-B",
                    str(BENCH_PATH),
                    "record",
                    "--out",
                    str(out_jsonl),
                    "--task-id",
                    "t-2",
                    "--project-alias",
                    "proj-1",
                    "--stack",
                    "python",
                    "--category",
                    "separable",
                    "--arm",
                    "single",
                    "--wall-seconds",
                    "10.0",
                    "--tests-passed",
                    "11",
                    "--tests-total",
                    "10",
                ],
                text=True,
                capture_output=True,
            )
            self.assertEqual(bad_tests.returncode, 2)

            bad_email = subprocess.run(
                [
                    sys.executable,
                    "-B",
                    str(BENCH_PATH),
                    "record",
                    "--out",
                    str(out_jsonl),
                    "--task-id",
                    "t-3",
                    "--project-alias",
                    "local@example.invalid",
                    "--stack",
                    "python",
                    "--category",
                    "separable",
                    "--arm",
                    "single",
                    "--wall-seconds",
                    "10.0",
                    "--tests-passed",
                    "5",
                    "--tests-total",
                    "5",
                ],
                text=True,
                capture_output=True,
            )
            self.assertEqual(bad_email.returncode, 2)

    def test_04_public_pilot_and_offline_copy(self) -> None:
        data = json.loads(DATA_JSON_PATH.read_text(encoding="utf-8"))
        html = (ROOT / "dag-lab.html").read_text(encoding="utf-8")
        offline = html.split('<script id="benchmark-fallback" type="application/json">')[1].split("</script>")[0]
        self.assertEqual(json.loads(offline), data)
        self.assertEqual(data, {
            "schema_version": 2,
            "suite": "suite-a",
            "summary": {"status": "pilot", "paired_tasks_total": 3, "target_paired_tasks": 10, "progress_pct": 30},
            "categories": {
                "separable": {"task_count": 2, "time_band_pct": [-50, -30], "cost_band_pct": [30, 50]},
                "coupled-short": {"task_count": 1, "time_band_pct": [0, 5], "cost_band_pct": [90, 95]},
                "dag-staged": {"task_count": 0, "time_band_pct": None, "cost_band_pct": None},
            },
        })

    def test_public_ranges_with_synthetic_runs(self) -> None:
        run = dict(task_id="local-only", project_alias="local-project", stack="demo",
                   category="separable", tests_passed=4, tests_total=4, passed=True,
                   tokens_total=1234, cost_relative=None, limiter="io", collisions_prevented=0)
        report = bench.generate_report([
            dict(run, arm="single", wall_seconds=100, cost_usd=1),
            dict(run, arm="dag-efficient", wall_seconds=78, cost_usd=1.5),
        ])
        public = bench.public_dashboard(report)
        self.assertNotIn("tasks", public)
        self.assertNotIn("local", json.dumps(public))
        self.assertEqual(public["categories"]["separable"], {
            "task_count": 1, "time_band_pct": [-25, -20], "cost_band_pct": [45, 55],
        })
        with tempfile.TemporaryDirectory() as tmp:
            root = pathlib.Path(tmp)
            (root / "data").mkdir()
            page = root / "dag-lab.html"
            page.write_text('<script id="benchmark-fallback" type="application/json">{}</script>')
            self.assertEqual(bench.write_dashboard(root, report, check=False), 0)
            self.assertEqual(bench.write_dashboard(root, report, check=True), 0)
            self.assertEqual(json.loads((root / "data/benchmarks.json").read_text()), public)
            self.assertNotIn("local", page.read_text())
            page.write_text(page.read_text().replace("separable", "stale"))
            with contextlib.redirect_stderr(io.StringIO()):
                self.assertEqual(bench.write_dashboard(root, report, check=True), 1)

    def test_documented_steps_end_in_the_result_they_announce(self) -> None:
        """Whoever pastes the steps of the lab page, or of the guide, gets the comparison written there."""
        page = html.unescape((ROOT / "dag-lab.html").read_text(encoding="utf-8"))
        guide = (HERE / "README.md").read_text(encoding="utf-8")
        for name, text, command in (("page", page, r'<pre id="cmd-bench-\d"[^>]*>(.*?)</pre>'),
                                    ("guide", guide, r"```bash\n(.*?)```")):
            with self.subTest(name), tempfile.TemporaryDirectory() as tmp:
                copy = pathlib.Path(tmp, "repo")
                for folder in ("benchmarks", "pstack", "data"):
                    shutil.copytree(ROOT / folder, copy / folder)
                shutil.copy(ROOT / "dag-lab.html", copy)
                steps = "\n".join(re.findall(command, text, re.S)).replace("/tmp/", f"{tmp}/")
                run = subprocess.run(["bash", "-ec", steps], cwd=copy, capture_output=True, text=True)
                self.assertEqual(run.returncode, 0, run.stderr)
                row = "".join(line for line in run.stdout.splitlines() if line.startswith("| `separable` | 1 |"))
                self.assertTrue(row, "No comparison at the end")
                for change in re.findall(r"([-+][\d.]+)% \(", row):
                    self.assertIn(f"{abs(float(change)):g} %".replace(".", ","), text)
        self.assertIn(row, guide)

    def test_05_sign_test_and_powered_status(self) -> None:
        self.assertEqual(bench._exact_sign_test_p(6, 0), 0.03125)
        self.assertIsNone(bench._exact_sign_test_p(0, 0))

        synthetic_runs = []
        for idx in range(1, 7):
            synthetic_runs.append(
                {
                    "task_id": f"task-{idx}",
                    "project_alias": "proj-x",
                    "stack": "go",
                    "category": "separable",
                    "arm": "single",
                    "repeat": 1,
                    "wall_seconds": 100.0,
                    "tokens_total": 10000,
                    "cost_usd": 0.2,
                    "cost_relative": None,
                    "tests_passed": 10,
                    "tests_total": 10,
                    "passed": True,
                    "collisions_prevented": 0,
                    "limiter": "llm_latency",
                    "model_tier": "same-tier",
                    "harness": "isolated-worktree",
                }
            )
            synthetic_runs.append(
                {
                    "task_id": f"task-{idx}",
                    "project_alias": "proj-x",
                    "stack": "go",
                    "category": "separable",
                    "arm": "dag-efficient",
                    "repeat": 1,
                    "wall_seconds": 60.0,
                    "tokens_total": 13500,
                    "cost_usd": 0.27,
                    "cost_relative": None,
                    "tests_passed": 10,
                    "tests_total": 10,
                    "passed": True,
                    "collisions_prevented": 1,
                    "limiter": "llm_latency",
                    "model_tier": "same-tier",
                    "harness": "isolated-worktree",
                }
            )
        rep = bench.generate_report(synthetic_runs)
        self.assertEqual(rep["summary"]["status"], "powered")
        self.assertEqual(rep["summary"]["collisions_prevented_total"], 6)
        self.assertEqual(rep["categories"]["separable"]["sign_test_p"], 0.03125)


if __name__ == "__main__":
    unittest.main()
