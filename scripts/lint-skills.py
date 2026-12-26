#!/usr/bin/env python3
"""Validate all core + generated pstack skills for budget, triggers, and schema."""

from __future__ import annotations

import pathlib
import re
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAX_AUTO_CATALOG_BYTES = 2500
MAX_SKILL_BODY_BYTES = 4096

NEGATIVE_PROMPTS = [
    "estatus",
    "cómo vamos",
    "pruébalo",
    "mi estilo",
    "pstack",
    "poteto",
    "statechart",
    "revisa esto",
    "haz un resumen",
    "explica este error",
    "optimiza esta función",
    "limpia este archivo",
]


def parse_frontmatter(path: pathlib.Path) -> tuple[dict[str, str], str]:
    text = path.read_text(encoding="utf-8")
    parts = text.split("---", 2)
    if len(parts) < 3:
        raise ValueError(f"Missing YAML frontmatter in {path}")
    fm_raw, body = parts[1], parts[2]
    data: dict[str, str] = {}
    for line in fm_raw.strip().splitlines():
        if ":" not in line:
            continue
        k, v = line.split(":", 1)
        data[k.strip()] = v.strip().strip('"').strip("'")
    return data, body


def main() -> int:
    skills: dict[str, tuple[dict[str, str], pathlib.Path, str]] = {}

    for p in sorted((ROOT / "skills").glob("*/SKILL.md")):
        slug = p.parent.name
        fm, body = parse_frontmatter(p)
        skills[slug] = (fm, p.parent, body)

    with tempfile.TemporaryDirectory() as tmp:
        gen_dir = pathlib.Path(tmp) / "pstack-skills"
        subprocess.run(
            [sys.executable, "-B", str(ROOT / "pstack" / "gen.py"), "--out-skills", str(gen_dir)],
            check=True,
        )
        for p in sorted(gen_dir.glob("*/SKILL.md")):
            slug = p.parent.name
            if slug in skills:
                raise AssertionError(f"Duplicate skill name across core and pstack: {slug}")
            fm, body = parse_frontmatter(p)
            skills[slug] = (fm, p.parent, body)

        auto_catalog_bytes = 0
        auto_phrases: list[tuple[str, str]] = []
        triggers_by_skill: dict[str, list[str]] = {}

        for slug, (fm, skill_dir, body) in sorted(skills.items()):
            if fm.get("name") != slug:
                raise AssertionError(f"{slug}: frontmatter name={fm.get('name')!r}")
            if fm.get("source") != "agentic-playbook":
                raise AssertionError(f"{slug}: missing source: agentic-playbook")
            desc = fm.get("description", "")
            if not desc:
                raise AssertionError(f"{slug}: empty description")
            if len(body.encode("utf-8")) >= MAX_SKILL_BODY_BYTES:
                raise AssertionError(f"{slug}: body >= {MAX_SKILL_BODY_BYTES} B")

            is_slash_only = fm.get("disable-model-invocation") == "true"
            openai_yaml = skill_dir / "agents" / "openai.yaml"
            if not openai_yaml.is_file():
                raise AssertionError(f"{slug}: missing agents/openai.yaml")
            yaml_text = openai_yaml.read_text(encoding="utf-8")
            expected_allow = "allow_implicit_invocation: false" if is_slash_only else "allow_implicit_invocation: true"
            if expected_allow not in yaml_text:
                raise AssertionError(f"{slug}: openai.yaml missing {expected_allow!r}")

            phrases = [m.strip() for m in re.findall(r"'([^']+)'", desc) if m.strip()]
            triggers_by_skill[slug] = phrases

            if not is_slash_only:
                auto_catalog_bytes += len(slug.encode("utf-8")) + len(desc.encode("utf-8"))
                for ph in phrases:
                    auto_phrases.append((slug, ph))

        if auto_catalog_bytes > MAX_AUTO_CATALOG_BYTES:
            raise AssertionError(
                f"Auto-trigger catalog too large: {auto_catalog_bytes} B > {MAX_AUTO_CATALOG_BYTES} B"
            )

        # Pairwise collision check across ALL skills
        names = sorted(triggers_by_skill)
        for i, a in enumerate(names):
            for b in names[i + 1 :]:
                for pa in triggers_by_skill[a]:
                    pa_l = pa.lower()
                    if pa_l == b.lower():
                        raise AssertionError(f"Trigger collision: {a} phrase {pa!r} == skill name {b!r}")
                    for pb in triggers_by_skill[b]:
                        pb_l = pb.lower()
                        if pa_l.startswith("/") and pb_l.startswith("/"):
                            collides = pa_l == pb_l
                        else:
                            collides = pa_l == pb_l or pa_l in pb_l or pb_l in pa_l
                        if collides:
                            raise AssertionError(
                                f"Trigger collision between {a} ({pa!r}) and {b} ({pb!r})"
                            )

        # Negative trigger check: ordinary chat messages match ZERO quoted trigger phrases
        all_phrases = [(s, ph) for s, phs in triggers_by_skill.items() for ph in phs]
        for msg in NEGATIVE_PROMPTS:
            msg_l = msg.lower()
            for slug, ph in all_phrases:
                if ph.lower() in msg_l:
                    raise AssertionError(f"Negative prompt {msg!r} falsely matched {slug}: {ph!r}")

        print(
            f"PASS: {len(skills)} skills checked, auto-trigger catalog={auto_catalog_bytes} B "
            f"(limit {MAX_AUTO_CATALOG_BYTES} B), 0 collisions, {len(NEGATIVE_PROMPTS)} negative tests OK."
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
