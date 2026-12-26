#!/usr/bin/env python3
"""Generate pstack multi-harness wrappers and compact cheatsheet from aliases.tsv."""

from __future__ import annotations

import argparse
import csv
import pathlib
import sys
import tempfile

REQUIRED_COLUMNS = ["slug", "upstream", "implicit", "category", "summary", "triggers", "extra"]
MAX_IMPLICIT_DESC_BYTES = 180
MAX_SKILL_BODY_BYTES = 4096
MAX_CHEATSHEET_BYTES = 2560


def default_aliases_path() -> pathlib.Path:
    return pathlib.Path(__file__).resolve().parent / "aliases.tsv"


def load_aliases(path: pathlib.Path) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8", newline="") as fh:
        reader = csv.DictReader(fh, delimiter="\t")
        if reader.fieldnames != REQUIRED_COLUMNS:
            raise ValueError(f"Expected columns {REQUIRED_COLUMNS}, got {reader.fieldnames}")
        rows = list(reader)

    if not rows:
        raise ValueError("aliases.tsv contains no rows")

    seen: set[str] = set()
    for row in rows:
        for col in REQUIRED_COLUMNS:
            if row.get(col) is None:
                raise ValueError(f"Missing column '{col}' in row {row}")
            row[col] = row[col].strip()
        slug = row["slug"]
        if not slug or slug in seen:
            raise ValueError(f"Invalid or duplicate slug: {slug!r}")
        seen.add(slug)
        if row["implicit"] not in {"y", "n"}:
            raise ValueError(f"Invalid implicit flag for {slug}: {row['implicit']!r}")
        for col in ("upstream", "category", "summary", "triggers"):
            if not row[col]:
                raise ValueError(f"Empty {col} for {slug}")
    return rows


def load_local_aliases(path: pathlib.Path, valid_slugs: set[str]) -> dict[str, list[str]]:
    """Parse optional local 2-column TSV (slug<TAB>extra_triggers)."""
    mapping: dict[str, list[str]] = {}
    saw_data = False
    for lineno, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        stripped = raw.strip()
        if not stripped or stripped.startswith("#"):
            continue
        parts = raw.split("\t", 1)
        if len(parts) != 2:
            raise ValueError(f"{path}:{lineno}: expected '<slug>\\t<extra_triggers>'")
        slug = parts[0].strip()
        raw_triggers = parts[1].strip()
        if not saw_data and slug == "slug" and raw_triggers.lower() in {"extra_triggers", "triggers"}:
            saw_data = True
            continue
        saw_data = True
        if slug not in valid_slugs:
            raise ValueError(f"{path}:{lineno}: unknown pstack slug {slug!r}")
        phrases = [item.strip().strip("'\"") for item in raw_triggers.split(",")]
        cleaned = [ph for ph in phrases if ph]
        if not cleaned:
            raise ValueError(f"{path}:{lineno}: empty extra_triggers for {slug!r}")
        mapping.setdefault(slug, []).extend(cleaned)
    return mapping


def merge_local_aliases(
    rows: list[dict[str, str]],
    local_map: dict[str, list[str]],
) -> list[dict[str, str]]:
    """Append local trigger phrases without duplicates and mark preferred cheatsheet alias."""
    merged: list[dict[str, str]] = []
    for row in rows:
        item = dict(row)
        extras = local_map.get(item["slug"])
        if extras:
            existing = [p.strip().strip("'\"") for p in item["triggers"].split(",") if p.strip()]
            seen = {p.lower() for p in existing}
            combined = list(existing)
            for ph in extras:
                if ph.lower() not in seen:
                    combined.append(ph)
                    seen.add(ph.lower())
            item["triggers"] = ", ".join(f"'{p}'" for p in combined)
            item["_local_alias"] = extras[0]
        merged.append(item)
    return merged


def build_description(row: dict[str, str]) -> str:
    return f"{row['summary']} Trigger ONLY on {row['triggers']}."


def _yaml_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace('"', '\\"')


def render_skill_md(row: dict[str, str]) -> str:
    desc = build_description(row)
    lines = [
        "---",
        f"name: {row['slug']}",
        "source: agentic-playbook",
        f'description: "{_yaml_escape(desc)}"',
    ]
    if row["implicit"] == "n":
        lines.append("disable-model-invocation: true")
    lines.extend(
        [
            "---",
            "",
            f"1. Read `~/.agents/pstack/adapter.md` once per session (expand `~` to `$HOME`), then read and execute `~/.agents/pstack/upstream/skills/{row['upstream']}/SKILL.md`.",
        ]
    )
    extra = row["extra"]
    if extra and extra != "-":
        lines.append(f"2. {extra}")
    lines.append("")
    return "\n".join(lines)


def render_openai_yaml(row: dict[str, str]) -> str:
    title = " ".join(part.capitalize() for part in row["slug"].split("-"))
    allow = "true" if row["implicit"] == "y" else "false"
    return (
        "interface:\n"
        f'  display_name: "{_yaml_escape(title)}"\n'
        f'  short_description: "{_yaml_escape(row["summary"])}"\n'
        "policy:\n"
        f"  allow_implicit_invocation: {allow}\n"
    )


def _cheatsheet_triggers(row: dict[str, str]) -> str:
    if row.get("_local_alias"):
        return row["_local_alias"]
    parts = [p.strip().strip("'") for p in row["triggers"].split(",")]
    natural = [p for p in parts if p != f"/{row['slug']}"]
    return natural[0] if natural else ""


def render_cheatsheet(rows: list[dict[str, str]]) -> str:
    core = [r for r in rows if r["implicit"] == "y"]
    explicit = [r for r in rows if r["implicit"] == "n"]

    lines = [
        "# pstack Commands (36)",
        "",
        f"## Core Auto ({len(core)})",
        "|Cmd|Summary|Alias|",
        "|---|---|---|",
    ]
    for r in core:
        lines.append(f"|/{r['slug']}|{r['summary']}|{_cheatsheet_triggers(r)}|")

    lines.extend(
        [
            "",
            f"## Slash-Only ({len(explicit)})",
            "|Cmd|Summary|Alias|",
            "|---|---|---|",
        ]
    )
    for r in explicit:
        lines.append(f"|/{r['slug']}|{r['summary']}|{_cheatsheet_triggers(r)}|")
    lines.append("")
    return "\n".join(lines)


def write_skills(rows: list[dict[str, str]], out_dir: pathlib.Path) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    for row in rows:
        skill_dir = out_dir / row["slug"]
        (skill_dir / "agents").mkdir(parents=True, exist_ok=True)
        (skill_dir / "SKILL.md").write_text(render_skill_md(row), encoding="utf-8")
        (skill_dir / "agents" / "openai.yaml").write_text(render_openai_yaml(row), encoding="utf-8")


def verify_upstream(rows: list[dict[str, str]], upstream_dir: pathlib.Path) -> None:
    missing: list[str] = []
    worker = upstream_dir / "skills" / "poteto-mode" / "worker.md"
    if not worker.is_file():
        missing.append(str(worker))
    for row in rows:
        target = upstream_dir / "skills" / row["upstream"] / "SKILL.md"
        if not target.is_file():
            missing.append(f"{row['slug']} -> {target}")
    if missing:
        raise FileNotFoundError("Missing upstream targets:\n  " + "\n  ".join(missing))


def check_all(rows: list[dict[str, str]]) -> None:
    for row in rows:
        desc = build_description(row)
        if row["implicit"] == "y" and len(desc.encode("utf-8")) > MAX_IMPLICIT_DESC_BYTES:
            raise ValueError(
                f"Implicit description too long for {row['slug']}: "
                f"{len(desc.encode('utf-8'))} B > {MAX_IMPLICIT_DESC_BYTES} B"
            )
        body_bytes = len(render_skill_md(row).encode("utf-8"))
        if body_bytes > MAX_SKILL_BODY_BYTES:
            raise ValueError(f"Generated SKILL.md for {row['slug']} exceeds {MAX_SKILL_BODY_BYTES} B")

    sheet = render_cheatsheet(rows)
    sheet_bytes = len(sheet.encode("utf-8"))
    if sheet_bytes > MAX_CHEATSHEET_BYTES:
        raise ValueError(f"Generated CHEATSHEET.md too large: {sheet_bytes} B > {MAX_CHEATSHEET_BYTES} B")

    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = pathlib.Path(tmp)
        write_skills(rows, tmp_path / "a")
        write_skills(rows, tmp_path / "b")
        for row in rows:
            for rel in ("SKILL.md", "agents/openai.yaml"):
                a = (tmp_path / "a" / row["slug"] / rel).read_text(encoding="utf-8")
                b = (tmp_path / "b" / row["slug"] / rel).read_text(encoding="utf-8")
                if a != b:
                    raise AssertionError(f"Non-deterministic generation for {row['slug']}/{rel}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Generate pstack wrappers and cheatsheet from aliases.tsv.")
    parser.add_argument("--aliases", type=pathlib.Path, default=default_aliases_path())
    parser.add_argument("--local-aliases", type=pathlib.Path, help="Optional 2-column TSV of extra local triggers")
    parser.add_argument("--out-skills", type=pathlib.Path, help="Output directory for generated skill folders")
    parser.add_argument("--out-cheatsheet", type=pathlib.Path, help="Output path for CHEATSHEET.md")
    parser.add_argument("--verify-upstream", type=pathlib.Path, help="Verify all upstream targets exist")
    parser.add_argument("--list-implicit", action="store_true", help="Print implicit (auto-trigger) slugs")
    parser.add_argument("--list-all", action="store_true", help="Print all slugs")
    parser.add_argument("--check", action="store_true", help="Validate schema, byte budgets, and determinism")
    args = parser.parse_args(argv)

    rows = load_aliases(args.aliases)
    if args.local_aliases and args.local_aliases.is_file():
        local_map = load_local_aliases(args.local_aliases, {r["slug"] for r in rows})
        rows = merge_local_aliases(rows, local_map)

    if args.verify_upstream:
        verify_upstream(rows, args.verify_upstream)
    if args.out_skills:
        write_skills(rows, args.out_skills)
    if args.out_cheatsheet:
        args.out_cheatsheet.parent.mkdir(parents=True, exist_ok=True)
        args.out_cheatsheet.write_text(render_cheatsheet(rows), encoding="utf-8")
    if args.list_implicit:
        for r in rows:
            if r["implicit"] == "y":
                print(r["slug"])
    if args.list_all:
        for r in rows:
            print(r["slug"])
    if args.check:
        check_all(rows)
        sheet_bytes = len(render_cheatsheet(rows).encode("utf-8"))
        print(f"OK: {len(rows)} aliases verified, CHEATSHEET.md={sheet_bytes} B.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
