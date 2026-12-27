#!/usr/bin/env python3
"""Deterministic DAG validator, write/resource collision detector, and batch planner."""

from __future__ import annotations

import argparse
import collections
import json
import pathlib
import re
import sys
from typing import Any

PROFILES: dict[str, dict[str, Any]] = {
    "efficient": {"max_write_workers": 3, "max_read_workers": 4, "dispatch_mode": "wave-gated-dag"},
    "frugal": {"max_write_workers": 1, "max_read_workers": 2, "dispatch_mode": "sequential-first"},
    "speed": {"max_write_workers": 6, "max_read_workers": 6, "dispatch_mode": "event-driven-dag"},
}

VALID_SIZES = {"small", "medium", "large"}
_WINDOWS_DRIVE_RE = re.compile(r"^[A-Za-z]:")


def _norm_parts(raw_path: str) -> tuple[str, ...]:
    """Normalize a relative write path lexically and reject parent traversal or absolutes.

    Limitation: checks lexical relative paths only; symlinked directories pointing to the
    same target cannot be resolved without touching the host filesystem.
    """
    cleaned = raw_path.strip().replace("\\", "/")
    if not cleaned:
        raise ValueError("Write path cannot be empty")
    if cleaned.startswith("/") or _WINDOWS_DRIVE_RE.match(cleaned):
        raise ValueError(f"Absolute write paths are not allowed: {raw_path!r}")
    raw_segments = cleaned.split("/")
    if ".." in raw_segments:
        raise ValueError(f"Parent traversal '..' is not allowed in write path: {raw_path!r}")
    parts = [seg for seg in raw_segments if seg and seg != "."]
    return tuple(parts)


def paths_collide(path_a: str, path_b: str) -> bool:
    """Return True if two relative write paths overlap by lexical directory prefix."""
    parts_a = _norm_parts(path_a)
    parts_b = _norm_parts(path_b)
    if not parts_a or not parts_b:
        return True
    if len(parts_a) <= len(parts_b):
        return parts_b[: len(parts_a)] == parts_a
    return parts_a[: len(parts_b)] == parts_b


def tasks_collide(task_a: dict[str, Any], task_b: dict[str, Any]) -> list[str]:
    """Return conflicting exclusive resources or overlapping write paths between two tasks."""
    conflicts: list[str] = []
    shared_res = sorted(set(task_a["exclusive_resources"]) & set(task_b["exclusive_resources"]))
    for res in shared_res:
        conflicts.append(f"resource:{res}")

    if task_a["writes"] and task_b["writes"]:
        if not (task_a["worktree_isolated"] and task_b["worktree_isolated"]):
            for wa in task_a["writes"]:
                for wb in task_b["writes"]:
                    if paths_collide(wa, wb):
                        conflicts.append(f"{wa} <-> {wb}")
    return conflicts


def _normalize_task(raw: dict[str, Any]) -> dict[str, Any]:
    if not isinstance(raw, dict) or not raw.get("id") or not isinstance(raw["id"], str):
        raise ValueError("Each task must be an object with a non-empty string 'id'")
    tid = raw["id"].strip()
    size = raw.get("size", "medium")
    if size not in VALID_SIZES:
        raise ValueError(f"Task '{tid}' has invalid size '{size}' (expected small|medium|large)")

    deps = raw.get("depends_on") or []
    writes = raw.get("writes") or []
    resources = raw.get("exclusive_resources") or []
    inputs = raw.get("inputs") or []
    for field_name, val in (
        ("depends_on", deps),
        ("writes", writes),
        ("exclusive_resources", resources),
        ("inputs", inputs),
    ):
        if not isinstance(val, list) or not all(isinstance(x, str) for x in val):
            raise ValueError(f"Task '{tid}' {field_name} must be a list of strings")

    for field_name in ("skill", "verify"):
        if not isinstance(raw.get(field_name) or "", str):
            raise ValueError(f"Task '{tid}' {field_name} must be a string")

    for w in writes:
        _norm_parts(w)

    return {
        "id": tid,
        "title": str(raw.get("title") or tid),
        "depends_on": list(dict.fromkeys(deps)),
        "writes": list(writes),
        "exclusive_resources": [r.strip() for r in resources if r.strip()],
        "read_heavy": bool(raw.get("read_heavy", False)),
        "size": size,
        "coupled": bool(raw.get("coupled", False)),
        "worktree_isolated": bool(raw.get("worktree_isolated", False)),
        "inputs": [i.strip() for i in inputs if i.strip()],
        "skill": (raw.get("skill") or "").strip(),
        "verify": (raw.get("verify") or "").strip(),
    }


def topological_waves(tasks: list[dict[str, Any]]) -> list[list[dict[str, Any]]]:
    """Group tasks into topological dependency waves using Kahn's algorithm."""
    by_id: dict[str, dict[str, Any]] = {}
    for task in tasks:
        tid = task["id"]
        if tid in by_id:
            raise ValueError(f"Duplicate task id: '{tid}'")
        by_id[tid] = task

    children: dict[str, list[str]] = collections.defaultdict(list)
    in_degree: dict[str, int] = {}
    for task in tasks:
        tid = task["id"]
        for dep in task["depends_on"]:
            if dep == tid:
                raise ValueError(f"Self-dependency cycle on task '{tid}'")
            if dep not in by_id:
                raise ValueError(f"Task '{tid}' depends on unknown task '{dep}'")
            children[dep].append(tid)
        in_degree[tid] = len(task["depends_on"])

    ready = [t["id"] for t in tasks if in_degree[t["id"]] == 0]
    waves: list[list[dict[str, Any]]] = []
    visited = 0

    while ready:
        waves.append([by_id[tid] for tid in ready])
        visited += len(ready)
        next_ready: list[str] = []
        for tid in ready:
            for child in children[tid]:
                in_degree[child] -= 1
                if in_degree[child] == 0:
                    next_ready.append(child)
        ready = next_ready

    if visited != len(tasks):
        cyclic = [t["id"] for t in tasks if in_degree[t["id"]] > 0]
        raise ValueError(f"Cycle detected involving tasks: {', '.join(cyclic)}")
    return waves


def split_wave_collisions(
    wave: list[dict[str, Any]],
) -> tuple[list[list[dict[str, Any]]], list[dict[str, Any]]]:
    """Split tasks within a wave into collision-free sub-waves."""
    sub_waves: list[list[dict[str, Any]]] = []
    collisions: list[dict[str, Any]] = []

    for task in wave:
        placed = False
        for sw in sub_waves:
            sw_overlaps = []
            for existing in sw:
                ov = tasks_collide(task, existing)
                if ov:
                    sw_overlaps.append((existing["id"], ov))
            if not sw_overlaps:
                sw.append(task)
                placed = True
                break
            for other_id, ov in sw_overlaps:
                collisions.append({"task_a": other_id, "task_b": task["id"], "paths": ov})
        if not placed:
            sub_waves.append([task])

    return sub_waves, collisions


def resolve_settings(
    profile_name: str,
    max_writers: int | None,
    max_readers: int | None,
) -> dict[str, Any]:
    if profile_name not in PROFILES:
        raise ValueError(f"Unknown profile '{profile_name}' (expected: {', '.join(PROFILES)})")
    settings = dict(PROFILES[profile_name])
    if max_writers is not None:
        if max_writers < 1:
            raise ValueError("--max-writers must be >= 1")
        settings["max_write_workers"] = min(settings["max_write_workers"], max_writers)
    if max_readers is not None:
        if max_readers < 1:
            raise ValueError("--max-readers must be >= 1")
        settings["max_read_workers"] = min(settings["max_read_workers"], max_readers)
    return settings


def build_briefs(waves: list[list[dict[str, Any]]]) -> list[dict[str, Any]]:
    """Derive one worker brief per task, in execution order, from the plan alone."""
    tasks = [task for wave in waves for task in wave]
    return [
        {
            "id": t["id"],
            "goal": t["title"],
            "inputs": t["inputs"],
            "after": t["depends_on"],
            "writes": t["writes"],
            "isolated": t["worktree_isolated"],
            "locks": t["exclusive_resources"],
            "skill": t["skill"],
            "verify": t["verify"],
            "next": [other["id"] for other in tasks if t["id"] in other["depends_on"]],
        }
        for t in tasks
    ]


def route_plan(
    plan: dict[str, Any],
    cli_profile: str | None = None,
    max_writers: int | None = None,
    max_readers: int | None = None,
    briefs: bool = False,
) -> dict[str, Any]:
    """Validate dependencies, detect write/resource overlaps, and emit wave batches."""
    if not isinstance(plan, dict):
        raise ValueError("Input plan must be a JSON object")
    raw_tasks = plan.get("tasks")
    if not isinstance(raw_tasks, list) or len(raw_tasks) == 0:
        raise ValueError("Input plan must define a non-empty 'tasks' array")

    tasks = [_normalize_task(item) for item in raw_tasks]
    profile_name = cli_profile or str(plan.get("profile") or "efficient")
    settings = resolve_settings(profile_name, max_writers, max_readers)

    raw_waves = topological_waves(tasks)
    effective_waves: list[list[dict[str, Any]]] = []
    write_collisions: list[dict[str, Any]] = []
    for wave in raw_waves:
        sub_waves, wave_collisions = split_wave_collisions(wave)
        effective_waves.extend(sub_waves)
        write_collisions.extend(wave_collisions)

    has_edges = any(t["depends_on"] for t in tasks)
    has_coupled = any(t["coupled"] for t in tasks)
    n_tasks = len(tasks)
    all_read_only = all(len(t["writes"]) == 0 for t in tasks)
    any_read_heavy = any(t["read_heavy"] for t in tasks)
    all_small_no_read = all(t["size"] == "small" and not t["read_heavy"] for t in tasks)

    if n_tasks == 1:
        selected_mode = "single-agent"
        reason = "Single atomic task; one agent avoids multi-agent coordination tax."
    elif has_coupled:
        selected_mode = "single-agent"
        reason = "Coupled tasks kept in 1 agent to avoid rework and sync overhead."
    elif len(raw_waves) == n_tasks:
        selected_mode = "single-agent"
        reason = "Each task waits for the previous one; more agents would add handoffs and save no time."
    elif profile_name == "frugal":
        if all_read_only and any_read_heavy:
            selected_mode = "workflow-dag" if has_edges else "subagent-fanout"
            reason = "Read-only heavy inspection; bounded read subagents compress context."
        elif has_edges and n_tasks > 3:
            selected_mode = "workflow-dag"
            reason = "DAG dependencies under frugal cap (1 write worker per wave)."
        else:
            selected_mode = "single-agent"
            reason = "Frugal mode serializes writes in 1 agent to avoid token multiplier."
    elif profile_name == "speed":
        if has_edges or len(effective_waves) > 1:
            selected_mode = "workflow-dag"
            reason = "DAG dependencies or serialized conflicts under event-driven wave dispatch."
        else:
            selected_mode = "subagent-fanout"
            reason = "Independent tasks parallelized up to operator cap."
    else:  # efficient default
        if all_small_no_read and n_tasks <= 3:
            selected_mode = "single-agent"
            reason = "<= 3 small non-read-heavy tasks; 1 agent is faster and cheaper."
        elif has_edges or len(effective_waves) > 1:
            selected_mode = "workflow-dag"
            reason = "DAG dependencies or write collisions serialized across verified waves."
        else:
            selected_mode = "subagent-fanout"
            reason = "Independent tasks dispatched in bounded parallel batches."

    wave_plan = []
    for idx, wave in enumerate(effective_waves, start=1):
        wave_read_only = all(len(t["writes"]) == 0 for t in wave)
        if selected_mode == "single-agent":
            limit = 1
        elif profile_name == "frugal" and not (all_read_only and any_read_heavy):
            limit = 1
        elif wave_read_only:
            limit = settings["max_read_workers"]
        else:
            limit = settings["max_write_workers"]

        batches = [[t["id"] for t in wave[i : i + limit]] for i in range(0, len(wave), limit)]
        wave_plan.append(
            {
                "wave": idx,
                "task_ids": [t["id"] for t in wave],
                "read_only": wave_read_only,
                "max_concurrency": limit,
                "batches": batches,
            }
        )

    result = {
        "goal": str(plan.get("goal", "")),
        "profile": profile_name,
        "selected_mode": selected_mode,
        "reason": reason,
        "raw_wave_count": len(raw_waves),
        "effective_wave_count": len(effective_waves),
        "waves": wave_plan,
        "write_collisions": write_collisions,
        "max_write_workers": 1 if selected_mode == "single-agent" else settings["max_write_workers"],
        "max_read_workers": 1 if selected_mode == "single-agent" else settings["max_read_workers"],
        "dispatch_mode": settings["dispatch_mode"],
        "central_verifier_required": True,
        "missing_verify": [t["id"] for t in tasks if t["writes"] and not t["verify"]],
    }
    if briefs:
        result["briefs"] = build_briefs(effective_waves)
    return result


def format_brief(brief: dict[str, Any]) -> str:
    inputs = list(brief["inputs"])
    if brief["after"]:
        inputs.append("verified output of " + ", ".join(brief["after"]))
    if brief["writes"]:
        scope = ["isolated worktree" if brief["isolated"] else "shared checkout"]
        default_check = "NOT SET, so no worse than base and its own tests pass"
    else:
        scope = ["read-only"]
        default_check = "findings are reported with evidence"
    if brief["locks"]:
        scope.append("locks " + ", ".join(brief["locks"]))
    lines = [
        f"Goal: {brief['goal']}",
        f"Inputs: {'; '.join(inputs) or 'none declared'}",
        f"Writes: {', '.join(brief['writes']) or 'nothing'} ({'; '.join(scope)})",
        f"Skill: {brief['skill'] or 'none'}",
        f"Done when: {brief['verify'] or default_check}",
        "Next: central verifier" + (f", then {', '.join(brief['next'])}" if brief["next"] else ""),
    ]
    # A newline inside a plan field must not add lines to the brief.
    return "\n".join([f"#### {brief['id']}", "```text", *(" ".join(line.split()) for line in lines), "```"])


def format_markdown(result: dict[str, Any]) -> str:
    lines = [
        "### DAG Plan",
        "",
        f"- **Profile:** `{result['profile']}`",
        f"- **Mode:** `{result['selected_mode']}` — {result['reason']}",
        (
            f"- **Caps:** writers `{result['max_write_workers']}` · readers `{result['max_read_workers']}` "
            f"· dispatch `{result['dispatch_mode']}` · central verifier required"
        ),
    ]
    if result["write_collisions"]:
        lines.append("- **Collisions (serialized):**")
        for col in result["write_collisions"]:
            lines.append(f"  - `{col['task_a']}` vs `{col['task_b']}` ({', '.join(col['paths'])})")
    else:
        lines.append("- **Write collisions:** none")
    if result["missing_verify"]:
        missing = ", ".join(f"`{tid}`" for tid in result["missing_verify"])
        lines.append(f"- **Missing done check (warning):** {missing}. Add `verify` with a command or an observable result.")
    else:
        lines.append("- **Done checks:** no writing task is missing one")

    lines.extend(["", "| Wave | Tasks | Max concurrency | Execution batches |", "|---|---|---:|---|"])
    for w in result["waves"]:
        batches_str = " -> ".join("[" + ", ".join(b) + "]" for b in w["batches"])
        lines.append(f"| Wave {w['wave']} | {', '.join(w['task_ids'])} | {w['max_concurrency']} | {batches_str} |")
    if "briefs" in result:
        lines.extend(["", "### Worker Briefs"])
        for brief in result["briefs"]:
            lines.extend(["", format_brief(brief)])
    return "\n".join(lines)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Deterministic DAG validator and collision planner.")
    parser.add_argument("--input", type=pathlib.Path, help="Path to JSON task plan (default: read stdin)")
    parser.add_argument(
        "--profile", choices=tuple(PROFILES), help="Override the plan's 'profile' (default: the plan's, or efficient)"
    )
    parser.add_argument("--max-writers", type=int, help="Operator ceiling on concurrent writers across profiles")
    parser.add_argument("--max-readers", type=int, help="Operator ceiling on concurrent readers across profiles")
    parser.add_argument("--briefs", action="store_true", help="Add a six-line worker brief per task")
    parser.add_argument("--format", choices=("markdown", "json"), default="markdown")
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        raw_text = args.input.read_text(encoding="utf-8") if args.input else sys.stdin.read()
        plan = json.loads(raw_text)
        result = route_plan(
            plan,
            cli_profile=args.profile,
            max_writers=args.max_writers,
            max_readers=args.max_readers,
            briefs=args.briefs,
        )
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2

    if args.format == "json":
        print(json.dumps(result, indent=2, ensure_ascii=False))
    else:
        print(format_markdown(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
