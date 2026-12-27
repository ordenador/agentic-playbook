#!/usr/bin/env python3
"""Standard Suite A benchmark validator, A/B scheduler, recorder, and reporter."""

from __future__ import annotations

import argparse
import importlib.util
import json
import math
import pathlib
import re
import statistics
import sys
from typing import Any

VALID_CATEGORIES = ("separable", "dag-staged", "coupled-short")
VALID_ARMS = ("single", "dag-efficient", "dag-speed", "dag-frugal")
VALID_LIMITERS = ("llm_latency", "test_suite", "build", "coordination", "io", "unknown")
TARGET_PAIRED_TASKS = 10
MIN_POWERED_PAIRS = 6

_UNSAFE_PATH_RE = re.compile(r"(?:/[U]sers/|/home/|[A-Za-z]:[/\\])")
_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")


def _load_dag_router() -> Any:
    router_path = pathlib.Path(__file__).resolve().parent.parent / "pstack" / "dag-router.py"
    spec = importlib.util.spec_from_file_location("pstack_dag_router", router_path)
    if not spec or not spec.loader:
        raise RuntimeError(f"Cannot load dag-router from {router_path}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _check_safe_text(field_name: str, value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"Field '{field_name}' must be a non-empty string")
    if _UNSAFE_PATH_RE.search(cleaned):
        raise ValueError(f"Field '{field_name}' must not contain local home/drive paths: {cleaned!r}")
    if _EMAIL_RE.search(cleaned):
        raise ValueError(f"Field '{field_name}' must not contain email addresses")
    return cleaned


def _parse_bool_flag(raw: str) -> bool:
    val = raw.strip().lower()
    if val in {"true", "1", "yes"}:
        return True
    if val in {"false", "0", "no"}:
        return False
    raise ValueError(f"Invalid boolean value: {raw!r} (expected true|false)")


def validate_spec_data(spec: Any) -> list[dict[str, Any]]:
    """Validate a Suite A task manifest and route every task's dag_plan via dag-router.py."""
    if not isinstance(spec, dict):
        raise ValueError("Task spec must be a JSON object")
    raw_tasks = spec.get("tasks")
    if not isinstance(raw_tasks, list) or not raw_tasks:
        raise ValueError("Task spec must define a non-empty 'tasks' list")

    dag_router = _load_dag_router()
    seen_ids: set[str] = set()
    summaries: list[dict[str, Any]] = []

    for idx, task in enumerate(raw_tasks):
        if not isinstance(task, dict):
            raise ValueError(f"tasks[{idx}] must be a JSON object")
        tid = _check_safe_text(f"tasks[{idx}].id", str(task.get("id") or ""))
        if tid in seen_ids:
            raise ValueError(f"Duplicate task id: {tid!r}")
        seen_ids.add(tid)

        cat = str(task.get("category") or "").strip()
        if cat not in VALID_CATEGORIES:
            raise ValueError(f"Task {tid!r} has invalid category {cat!r} (expected {VALID_CATEGORIES})")

        project_alias = _check_safe_text(f"{tid}.project_alias", str(task.get("project_alias") or ""))
        stack = _check_safe_text(f"{tid}.stack", str(task.get("stack") or ""))
        base_sha = _check_safe_text(f"{tid}.base_sha", str(task.get("base_sha") or ""))
        verify_cmd = _check_safe_text(f"{tid}.verify_cmd", str(task.get("verify_cmd") or ""))

        tests_expected = task.get("tests_expected")
        if not isinstance(tests_expected, int) or isinstance(tests_expected, bool) or tests_expected < 1:
            raise ValueError(f"Task {tid!r} tests_expected must be an integer >= 1")

        dag_plan = task.get("dag_plan")
        if not isinstance(dag_plan, dict):
            raise ValueError(f"Task {tid!r} must include a 'dag_plan' object")
        routed = dag_router.route_plan(dag_plan)

        summaries.append(
            {
                "id": tid,
                "project_alias": project_alias,
                "stack": stack,
                "category": cat,
                "base_sha": base_sha,
                "verify_cmd": verify_cmd,
                "tests_expected": tests_expected,
                "selected_mode": routed["selected_mode"],
                "effective_wave_count": routed["effective_wave_count"],
                "collisions_detected": len(routed["write_collisions"]),
            }
        )
    return summaries


def build_schedule(spec: dict[str, Any], repeats: int = 3, arms: list[str] | None = None) -> list[dict[str, Any]]:
    """Build a schedule that changes which arm runs first on every repeat and every task."""
    if repeats < 1:
        raise ValueError("--repeats must be >= 1")
    arm_list = arms or ["single", "dag-efficient"]
    if len(arm_list) < 2:
        raise ValueError("--arms must specify at least 2 comma-separated arms")
    for arm in arm_list:
        if arm not in VALID_ARMS:
            raise ValueError(f"Unknown arm {arm!r} (expected {VALID_ARMS})")

    validated = validate_spec_data(spec)
    schedule: list[dict[str, Any]] = []
    step = 1
    for task_idx, item in enumerate(validated):
        for repeat in range(1, repeats + 1):
            shift = (task_idx + repeat - 1) % len(arm_list)
            for arm in arm_list[shift:] + arm_list[:shift]:
                schedule.append(
                    {
                        "step": step,
                        "task_id": item["id"],
                        "category": item["category"],
                        "repeat": repeat,
                        "arm": arm,
                        "base_sha": item["base_sha"],
                        "verify_cmd": item["verify_cmd"],
                        "worktree_branch": f"bench/{item['id']}-{arm}-r{repeat}",
                    }
                )
                step += 1
    return schedule


def validate_record_payload(payload: dict[str, Any]) -> dict[str, Any]:
    """Validate and normalize a single anonymized benchmark run record."""
    task_id = _check_safe_text("task_id", str(payload.get("task_id") or ""))
    project_alias = _check_safe_text("project_alias", str(payload.get("project_alias") or ""))
    stack = _check_safe_text("stack", str(payload.get("stack") or ""))

    category = str(payload.get("category") or "").strip()
    if category not in VALID_CATEGORIES:
        raise ValueError(f"Invalid category {category!r} (expected {VALID_CATEGORIES})")

    arm = str(payload.get("arm") or "").strip()
    if arm not in VALID_ARMS:
        raise ValueError(f"Invalid arm {arm!r} (expected {VALID_ARMS})")

    repeat = payload.get("repeat", 1)
    if not isinstance(repeat, int) or isinstance(repeat, bool) or repeat < 1:
        raise ValueError("repeat must be an integer >= 1")

    wall_seconds = payload.get("wall_seconds")
    if isinstance(wall_seconds, bool) or not isinstance(wall_seconds, (int, float)) or wall_seconds <= 0:
        raise ValueError("wall_seconds must be a number > 0")

    tokens_total = payload.get("tokens_total")
    if tokens_total is not None:
        if isinstance(tokens_total, bool) or not isinstance(tokens_total, int) or tokens_total < 0:
            raise ValueError("tokens_total must be null or an integer >= 0")

    cost_usd = payload.get("cost_usd")
    if cost_usd is not None:
        if isinstance(cost_usd, bool) or not isinstance(cost_usd, (int, float)) or cost_usd < 0:
            raise ValueError("cost_usd must be null or a number >= 0")

    cost_relative = payload.get("cost_relative")
    if cost_relative is not None:
        if isinstance(cost_relative, bool) or not isinstance(cost_relative, (int, float)) or cost_relative <= 0:
            raise ValueError("cost_relative must be null or a number > 0")

    tests_passed = payload.get("tests_passed")
    tests_total = payload.get("tests_total")
    if isinstance(tests_passed, bool) or not isinstance(tests_passed, int) or tests_passed < 0:
        raise ValueError("tests_passed must be an integer >= 0")
    if isinstance(tests_total, bool) or not isinstance(tests_total, int) or tests_total < 1:
        raise ValueError("tests_total must be an integer >= 1")
    if tests_passed > tests_total:
        raise ValueError(f"tests_passed ({tests_passed}) cannot exceed tests_total ({tests_total})")

    passed = payload.get("passed")
    if passed is None:
        passed_bool = tests_passed == tests_total
    elif isinstance(passed, bool):
        passed_bool = passed
    else:
        raise ValueError("passed must be a boolean")

    collisions = payload.get("collisions_prevented", 0)
    if isinstance(collisions, bool) or not isinstance(collisions, int) or collisions < 0:
        raise ValueError("collisions_prevented must be an integer >= 0")

    limiter = str(payload.get("limiter") or "unknown").strip()
    if limiter not in VALID_LIMITERS:
        raise ValueError(f"Invalid limiter {limiter!r} (expected {VALID_LIMITERS})")

    model_tier = _check_safe_text("model_tier", str(payload.get("model_tier") or "same-tier"))
    harness = _check_safe_text("harness", str(payload.get("harness") or "unknown"))

    return {
        "task_id": task_id,
        "project_alias": project_alias,
        "stack": stack,
        "category": category,
        "arm": arm,
        "repeat": repeat,
        "wall_seconds": round(float(wall_seconds), 4),
        "tokens_total": tokens_total,
        "cost_usd": round(float(cost_usd), 6) if cost_usd is not None else None,
        "cost_relative": round(float(cost_relative), 6) if cost_relative is not None else None,
        "tests_passed": tests_passed,
        "tests_total": tests_total,
        "passed": passed_bool,
        "collisions_prevented": collisions,
        "limiter": limiter,
        "model_tier": model_tier,
        "harness": harness,
    }


def append_record(out_path: pathlib.Path, payload: dict[str, Any]) -> dict[str, Any]:
    record = validate_record_payload(payload)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(record, separators=(",", ":"), ensure_ascii=False) + "\n")
    return record


def load_runs(path: pathlib.Path) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for lineno, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        stripped = raw.strip()
        if not stripped:
            continue
        try:
            obj = json.loads(stripped)
            records.append(validate_record_payload(obj))
        except Exception as exc:
            raise ValueError(f"{path}:{lineno}: {exc}") from exc
    if not records:
        raise ValueError(f"No benchmark runs found in {path}")
    return records


def _exact_sign_test_p(wins: int, losses: int) -> float | None:
    """Exact two-sided binomial sign test (ties excluded)."""
    n = wins + losses
    if n == 0:
        return None
    k = min(wins, losses)
    tail = sum(math.comb(n, i) for i in range(0, k + 1)) / (2**n)
    return round(min(1.0, 2.0 * tail), 5)


def _summarize_arm(runs: list[dict[str, Any]]) -> dict[str, Any]:
    walls = [r["wall_seconds"] for r in runs]
    tokens_vals = [r["tokens_total"] for r in runs if r["tokens_total"] is not None]
    usd_vals = [r["cost_usd"] for r in runs if r["cost_usd"] is not None]
    rel_vals = [r["cost_relative"] for r in runs if r["cost_relative"] is not None]

    tokens_median: int | None = None
    if len(tokens_vals) == len(runs) and tokens_vals:
        tokens_median = int(round(statistics.median(tokens_vals)))

    cost_median: float | None = None
    cost_unit: str | None = None
    if len(usd_vals) == len(runs) and usd_vals:
        cost_median = round(float(statistics.median(usd_vals)), 4)
        cost_unit = "usd"
    elif len(rel_vals) == len(runs) and rel_vals:
        cost_median = round(float(statistics.median(rel_vals)), 4)
        cost_unit = "relative"

    passed_count = sum(1 for r in runs if r["passed"])
    return {
        "arm": runs[0]["arm"],
        "runs": len(runs),
        "wall_median_s": round(float(statistics.median(walls)), 2),
        "wall_range_s": [round(min(walls), 2), round(max(walls), 2)],
        "tokens_median": tokens_median,
        "cost_median": cost_median,
        "cost_unit": cost_unit,
        "pass_rate": round(passed_count / len(runs), 4),
    }


def _pct_delta(treat_val: float | int | None, base_val: float | int | None) -> float | None:
    if treat_val is None or base_val is None or base_val == 0:
        return None
    return round(((float(treat_val) - float(base_val)) / float(base_val)) * 100.0, 1)


def generate_report(
    runs: list[dict[str, Any]],
    baseline_arm: str = "single",
    treatment_arm: str = "dag-efficient",
) -> dict[str, Any]:
    """Compute detailed paired Suite A statistics from local JSONL runs."""
    by_task: dict[str, dict[str, list[dict[str, Any]]]] = {}
    for run in runs:
        by_task.setdefault(run["task_id"], {}).setdefault(run["arm"], []).append(run)

    paired_tasks: list[dict[str, Any]] = []
    for task_id, arms_map in by_task.items():
        if baseline_arm not in arms_map or treatment_arm not in arms_map:
            continue
        base_runs = arms_map[baseline_arm]
        treat_runs = arms_map[treatment_arm]
        base_summary = _summarize_arm(base_runs)
        treat_summary = _summarize_arm(treat_runs)

        # Pairwise cost delta uses the shared cost unit only
        cost_delta: float | None = None
        if base_summary["cost_unit"] and base_summary["cost_unit"] == treat_summary["cost_unit"]:
            cost_delta = _pct_delta(treat_summary["cost_median"], base_summary["cost_median"])

        time_delta = _pct_delta(treat_summary["wall_median_s"], base_summary["wall_median_s"])
        tokens_delta = _pct_delta(treat_summary["tokens_median"], base_summary["tokens_median"])

        ref = treat_runs[0]
        collisions = max(r["collisions_prevented"] for r in treat_runs)
        paired_tasks.append(
            {
                "task_id": task_id,
                "project_alias": ref["project_alias"],
                "stack": ref["stack"],
                "category": ref["category"],
                "limiter": ref["limiter"],
                "tests_passed": min(r["tests_passed"] for r in treat_runs),
                "tests_total": ref["tests_total"],
                "collisions_prevented": collisions,
                "baseline": base_summary,
                "treatment": treat_summary,
                "deltas": {
                    "time_delta_pct": time_delta,
                    "tokens_delta_pct": tokens_delta,
                    "cost_delta_pct": cost_delta,
                },
            }
        )

    categories_out: dict[str, dict[str, Any]] = {}
    for cat in VALID_CATEGORIES:
        cat_tasks = [t for t in paired_tasks if t["category"] == cat]
        if not cat_tasks:
            categories_out[cat] = {
                "task_count": 0,
                "time_median_delta_pct": None,
                "time_range_delta_pct": None,
                "cost_median_delta_pct": None,
                "cost_range_delta_pct": None,
                "baseline_pass_rate": None,
                "treatment_pass_rate": None,
                "time_wins": 0,
                "sign_test_p": None,
            }
            continue

        time_deltas = [t["deltas"]["time_delta_pct"] for t in cat_tasks if t["deltas"]["time_delta_pct"] is not None]
        cost_deltas = [t["deltas"]["cost_delta_pct"] for t in cat_tasks if t["deltas"]["cost_delta_pct"] is not None]
        wins = sum(1 for d in time_deltas if d < 0)
        losses = sum(1 for d in time_deltas if d > 0)
        base_pass = round(statistics.mean(t["baseline"]["pass_rate"] for t in cat_tasks), 4)
        treat_pass = round(statistics.mean(t["treatment"]["pass_rate"] for t in cat_tasks), 4)

        categories_out[cat] = {
            "task_count": len(cat_tasks),
            "time_median_delta_pct": round(float(statistics.median(time_deltas)), 1) if time_deltas else None,
            "time_range_delta_pct": [min(time_deltas), max(time_deltas)] if time_deltas else None,
            "cost_median_delta_pct": round(float(statistics.median(cost_deltas)), 1) if cost_deltas else None,
            "cost_range_delta_pct": [min(cost_deltas), max(cost_deltas)] if cost_deltas else None,
            "baseline_pass_rate": base_pass,
            "treatment_pass_rate": treat_pass,
            "time_wins": wins,
            "sign_test_p": _exact_sign_test_p(wins, losses),
        }

    paired_total = len(paired_tasks)
    powered = paired_total >= MIN_POWERED_PAIRS and any(
        cat_stats["sign_test_p"] is not None
        and cat_stats["sign_test_p"] <= 0.05
        and cat_stats["treatment_pass_rate"] == 1.0
        for cat_stats in categories_out.values()
    )
    if paired_total < MIN_POWERED_PAIRS:
        status = "pilot"
    elif powered:
        status = "powered"
    else:
        status = "inconclusive"

    return {
        "schema_version": 1,
        "suite": "suite-a",
        "baseline_arm": baseline_arm,
        "treatment_arm": treatment_arm,
        "summary": {
            "paired_tasks_total": paired_total,
            "target_paired_tasks": TARGET_PAIRED_TASKS,
            "min_powered_pairs": MIN_POWERED_PAIRS,
            "progress_pct": min(100, int(round((paired_total / TARGET_PAIRED_TASKS) * 100))),
            "status": status,
            "runs_total": len(runs),
            "collisions_prevented_total": sum(t["collisions_prevented"] for t in paired_tasks),
        },
        "categories": categories_out,
        "tasks": paired_tasks,
    }


def public_dashboard(report: dict[str, Any]) -> dict[str, Any]:
    """Allow only aggregate counts and outward-rounded five-point bands."""
    def band(bounds: list[float] | None) -> list[int] | None:
        if not bounds:
            return None
        low, high = math.floor(bounds[0] / 5) * 5, math.ceil(bounds[1] / 5) * 5
        if low == high:  # Never expose a singleton, even at a multiple of five.
            low -= 5
            high += 5
        return [low, high]

    summary = report["summary"]
    return {
        "schema_version": 2,
        "suite": "suite-a",
        "summary": {key: summary[key] for key in (
            "paired_tasks_total", "target_paired_tasks", "progress_pct", "status"
        )},
        "categories": {
            key: {
                "task_count": stats["task_count"],
                "time_band_pct": band(stats["time_range_delta_pct"]),
                "cost_band_pct": band(stats["cost_range_delta_pct"]),
            }
            for key, stats in report["categories"].items()
        },
    }


def write_dashboard(root: pathlib.Path, report: dict[str, Any], check: bool) -> int:
    if not report["tasks"]:
        raise ValueError("Dashboard requires paired single and dag-efficient runs")
    data = json.dumps(public_dashboard(report), indent=2) + "\n"
    path = root / "data/benchmarks.json"
    page = root / "dag-lab.html"
    html = page.read_text(encoding="utf-8")
    marker = '<script id="benchmark-fallback" type="application/json">'
    start = html.index(marker) + len(marker)
    end = html.index("</script>", start)
    updated = html[:start] + "\n" + data + "  " + html[end:]
    if check:
        if html != updated or path.read_text(encoding="utf-8") != data:
            print("FAIL: dashboard JSON or offline copy is stale", file=sys.stderr)
            return 1
    else:
        path.write_text(data, encoding="utf-8")
        page.write_text(updated, encoding="utf-8")
    return 0


def format_report_markdown(report: dict[str, Any]) -> str:
    summary = report["summary"]
    lines = [
        f"### Suite A Benchmark Report (`{report['baseline_arm']}` vs `{report['treatment_arm']}`)",
        "",
        (
            f"- **Status:** `{summary['status']}` · **Paired tasks:** {summary['paired_tasks_total']}/"
            f"{summary['target_paired_tasks']} (`{summary['progress_pct']}%`) · **Runs:** {summary['runs_total']} "
            f"· **Collisions prevented:** {summary['collisions_prevented_total']}"
        ),
        "",
        "| Category | Tasks | Time Δ median (range) | Cost Δ median (range) | Treat pass | Sign-test p |",
        "|---|---:|---|---|---:|---:|",
    ]
    for cat, stats in report["categories"].items():
        if stats["task_count"] == 0:
            lines.append(f"| `{cat}` | 0 | — | — | — | — |")
            continue
        t_rng = stats["time_range_delta_pct"]
        t_str = f"{stats['time_median_delta_pct']:+.1f}% ([{t_rng[0]:+.1f}%, {t_rng[1]:+.1f}%])"
        c_rng = stats["cost_range_delta_pct"]
        c_str = (
            f"{stats['cost_median_delta_pct']:+.1f}% ([{c_rng[0]:+.1f}%, {c_rng[1]:+.1f}%])"
            if stats["cost_median_delta_pct"] is not None and c_rng
            else "—"
        )
        p_str = f"{stats['sign_test_p']:.5f}" if stats["sign_test_p"] is not None else "—"
        lines.append(
            f"| `{cat}` | {stats['task_count']} | {t_str} | {c_str} | {stats['treatment_pass_rate'] * 100:.0f}% | {p_str} |"
        )

    lines.extend(
        [
            "",
            "| Task | Category | Stack | Base (s) | Treat (s) | Time Δ | Cost Δ | Limiter |",
            "|---|---|---|---:|---:|---:|---:|---|",
        ]
    )
    for t in report["tasks"]:
        td = t["deltas"]["time_delta_pct"]
        cd = t["deltas"]["cost_delta_pct"]
        td_str = f"{td:+.1f}%" if td is not None else "—"
        cd_str = f"{cd:+.1f}%" if cd is not None else "—"
        lines.append(
            f"| `{t['task_id']}` | `{t['category']}` | `{t['stack']}` | "
            f"{t['baseline']['wall_median_s']:.2f} | {t['treatment']['wall_median_s']:.2f} | "
            f"{td_str} | {cd_str} | `{t['limiter']}` |"
        )
    return "\n".join(lines)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Suite A standard benchmark toolkit.")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p_val = sub.add_parser("validate-spec", help="Validate task spec and route dag_plan entries.")
    p_val.add_argument("spec", type=pathlib.Path)

    p_sched = sub.add_parser("plan-schedule", help="Generate a schedule that changes the first arm every repeat.")
    p_sched.add_argument("spec", type=pathlib.Path)
    p_sched.add_argument("--repeats", type=int, default=3)
    p_sched.add_argument("--arms", default="single,dag-efficient")
    p_sched.add_argument("--format", choices=("markdown", "json"), default="markdown")

    p_rec = sub.add_parser("record", help="Validate and append a single anonymized run to JSONL.")
    p_rec.add_argument("--out", type=pathlib.Path, required=True)
    p_rec.add_argument("--task-id", required=True)
    p_rec.add_argument("--project-alias", required=True)
    p_rec.add_argument("--stack", required=True)
    p_rec.add_argument("--category", choices=VALID_CATEGORIES, required=True)
    p_rec.add_argument("--arm", choices=VALID_ARMS, required=True)
    p_rec.add_argument("--repeat", type=int, default=1)
    p_rec.add_argument("--wall-seconds", type=float, required=True)
    p_rec.add_argument("--tokens-total", type=int, default=None)
    p_rec.add_argument("--cost-usd", type=float, default=None)
    p_rec.add_argument("--cost-relative", type=float, default=None)
    p_rec.add_argument("--tests-passed", type=int, required=True)
    p_rec.add_argument("--tests-total", type=int, required=True)
    p_rec.add_argument("--passed", default=None)
    p_rec.add_argument("--collisions-prevented", type=int, default=0)
    p_rec.add_argument("--limiter", choices=VALID_LIMITERS, default="unknown")
    p_rec.add_argument("--model-tier", default="same-tier")
    p_rec.add_argument("--harness", default="unknown")

    dashboard = sub.add_parser("dashboard", help="Update public ranges and offline dashboard.")
    dashboard.add_argument("--input", type=pathlib.Path, required=True)
    dashboard.add_argument("--check", action="store_true")

    p_rep = sub.add_parser("report", help="Generate a detailed local Suite A JSON/Markdown report.")
    p_rep.add_argument("--input", type=pathlib.Path, required=True)
    p_rep.add_argument("--baseline", choices=VALID_ARMS, default="single")
    p_rep.add_argument("--treatment", choices=VALID_ARMS, default="dag-efficient")
    p_rep.add_argument("--out-json", type=pathlib.Path)
    p_rep.add_argument("--check-json", type=pathlib.Path)
    p_rep.add_argument("--out-md", type=pathlib.Path)
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        if args.cmd == "validate-spec":
            spec = json.loads(args.spec.read_text(encoding="utf-8"))
            summaries = validate_spec_data(spec)
            print(f"OK: validated {len(summaries)} task(s) via pstack/dag-router.py:")
            for s in summaries:
                print(
                    f"  - {s['id']} [{s['category']}] ({s['stack']}): "
                    f"mode={s['selected_mode']} waves={s['effective_wave_count']} collisions={s['collisions_detected']}"
                )
            return 0

        if args.cmd == "plan-schedule":
            spec = json.loads(args.spec.read_text(encoding="utf-8"))
            arms = [a.strip() for a in args.arms.split(",") if a.strip()]
            schedule = build_schedule(spec, repeats=args.repeats, arms=arms)
            if args.format == "json":
                print(json.dumps({"repeats": args.repeats, "arms": arms, "steps": schedule}, indent=2))
            else:
                print("| Step | Task | Category | Repeat | Arm | Branch | Verify |")
                print("|---:|---|---|---:|---|---|---|")
                for item in schedule:
                    print(
                        f"| {item['step']} | `{item['task_id']}` | `{item['category']}` | {item['repeat']} | "
                        f"`{item['arm']}` | `{item['worktree_branch']}` | `{item['verify_cmd']}` |"
                    )
            return 0

        if args.cmd == "record":
            payload = {
                "task_id": args.task_id,
                "project_alias": args.project_alias,
                "stack": args.stack,
                "category": args.category,
                "arm": args.arm,
                "repeat": args.repeat,
                "wall_seconds": args.wall_seconds,
                "tokens_total": args.tokens_total,
                "cost_usd": args.cost_usd,
                "cost_relative": args.cost_relative,
                "tests_passed": args.tests_passed,
                "tests_total": args.tests_total,
                "passed": _parse_bool_flag(args.passed) if args.passed is not None else None,
                "collisions_prevented": args.collisions_prevented,
                "limiter": args.limiter,
                "model_tier": args.model_tier,
                "harness": args.harness,
            }
            rec = append_record(args.out, payload)
            print(f"Recorded {rec['task_id']} ({rec['arm']} r{rec['repeat']}) -> {args.out}")
            return 0

        root = pathlib.Path(__file__).resolve().parents[1]
        if args.cmd == "dashboard":
            return write_dashboard(root, generate_report(load_runs(args.input)), args.check)

        if args.cmd == "report":
            for output in (args.out_json, args.out_md):
                if output and output.resolve() == root / "data/benchmarks.json":
                    raise ValueError("Use dashboard for data/benchmarks.json")
            runs = load_runs(args.input)
            report = generate_report(runs, baseline_arm=args.baseline, treatment_arm=args.treatment)
            rendered_json = json.dumps(report, indent=2, ensure_ascii=False) + "\n"
            rendered_md = format_report_markdown(report) + "\n"

            if args.out_json:
                args.out_json.parent.mkdir(parents=True, exist_ok=True)
                args.out_json.write_text(rendered_json, encoding="utf-8")

            if args.check_json:
                existing = args.check_json.read_text(encoding="utf-8") if args.check_json.is_file() else ""
                if existing != rendered_json:
                    print(f"FAIL: {args.check_json} is out of date with {args.input}", file=sys.stderr)
                    return 1

            if args.out_md:
                args.out_md.parent.mkdir(parents=True, exist_ok=True)
                args.out_md.write_text(rendered_md, encoding="utf-8")

            print(rendered_md, end="")
            return 0
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
