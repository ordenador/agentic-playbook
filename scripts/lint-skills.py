#!/usr/bin/env python3
"""Validate all core + generated pstack skills for budget, phrases, and schema."""

from __future__ import annotations

import pathlib
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "pstack"))
from gen import CUE, read_phrases
# The agent reads this much in every session, in exchange for finding a command from plain words.
MAX_CATALOG_BYTES = 8000
# With many skills installed, Claude Code shortens the descriptions. I saw it cut them here, so every phrase has to come before.
MAX_DESCRIPTION_CHARS = 200
MAX_SKILL_BODY_BYTES = 4096

# Selected built-ins, not an exhaustive list. Only the exposed slug competes
# with a command. For example, /pstack-swarm can still read upstream swarm.
# https://code.claude.com/docs/en/commands
# https://antigravity.google/docs/slash-commands/
RESERVED_SLUGS = {
    "boost", "browser", "clear", "compact", "goal", "grill-me", "help", "init",
    "learn", "model", "plan", "review", "schedule", "status", "swarm",
}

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
    "arregla el contador",
    "compara estos dos archivos",
    "divide esta función en dos",
    "revisa mi código",
    "qué hace esta línea",
    "fix this bug",
    "review my code",
    "what does this line do",
    "run the tests",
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

        catalog_bytes = 0
        triggers_by_skill: dict[str, list[str]] = {}

        for slug, (fm, skill_dir, body) in sorted(skills.items()):
            if slug.casefold() in RESERVED_SLUGS:
                raise AssertionError(f"Reserved command name: /{slug}")
            if fm.get("name") != slug:
                raise AssertionError(f"{slug}: frontmatter name={fm.get('name')!r}")
            if fm.get("source") != "agentic-playbook":
                raise AssertionError(f"{slug}: missing source: agentic-playbook")
            desc = fm.get("description", "")
            if not desc:
                raise AssertionError(f"{slug}: empty description")
            if len(desc) > MAX_DESCRIPTION_CHARS:
                raise AssertionError(f"{slug}: description has {len(desc)} characters, over {MAX_DESCRIPTION_CHARS}")
            if len(body.encode("utf-8")) >= MAX_SKILL_BODY_BYTES:
                raise AssertionError(f"{slug}: body >= {MAX_SKILL_BODY_BYTES} B")

            if "disable-model-invocation" in fm:
                raise AssertionError(f"{slug}: hidden from the agent, so plain words cannot start it")
            openai_yaml = skill_dir / "agents" / "openai.yaml"
            if not openai_yaml.is_file():
                raise AssertionError(f"{slug}: missing agents/openai.yaml")
            yaml_text = openai_yaml.read_text(encoding="utf-8")
            if "allow_implicit_invocation: true" not in yaml_text:
                raise AssertionError(f"{slug}: openai.yaml missing 'allow_implicit_invocation: true'")

            if CUE not in desc:
                raise AssertionError(f"{slug}: description needs {CUE.strip()!r} before its phrases")
            triggers_by_skill[slug] = [phrase for phrases in read_phrases(desc).values() for phrase in phrases]
            catalog_bytes += len(slug.encode("utf-8")) + len(desc.encode("utf-8"))

        if catalog_bytes > MAX_CATALOG_BYTES:
            raise AssertionError(f"Catalog too large: {catalog_bytes} B > {MAX_CATALOG_BYTES} B")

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
                        if pa_l in pb_l or pb_l in pa_l:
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
            f"PASS: {len(skills)} skills checked, catalog={catalog_bytes} B "
            f"(limit {MAX_CATALOG_BYTES} B), 0 collisions, {len(NEGATIVE_PROMPTS)} negative tests OK."
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
