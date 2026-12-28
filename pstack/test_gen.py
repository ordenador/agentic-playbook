#!/usr/bin/env python3
"""Unit tests for pstack/gen.py including aliases.local.tsv overlay support."""

from __future__ import annotations

import importlib.util
import pathlib
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent
GEN_PATH = HERE / "gen.py"

spec = importlib.util.spec_from_file_location("pstack_gen", GEN_PATH)
assert spec and spec.loader
gen = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gen)


class GenTests(unittest.TestCase):
    def test_01_local_aliases_merge_dedup_and_cheatsheet_budget(self) -> None:
        base_rows = gen.load_aliases(gen.default_aliases_path())
        valid = {r["slug"] for r in base_rows}

        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = pathlib.Path(tmp)
            local_file = tmp_path / "aliases.local.tsv"
            local_file.write_text(
                "# Personal extra triggers\n"
                "\n"
                "slug\textra_triggers\n"
                "poteto-help\t'my-help', show shortcuts, 'ayuda de comandos'\n"
                "poteto-mode\t'my-mode', 'my fast mode'\n",
                encoding="utf-8",
            )

            local_map = gen.load_local_aliases(local_file, valid)
            self.assertEqual(
                local_map["poteto-help"],
                ["my-help", "show shortcuts", "ayuda de comandos"],
            )

            merged = gen.merge_local_aliases(base_rows, local_map)
            out_skills = tmp_path / "skills"
            gen.write_skills(merged, out_skills)

            help_md = (out_skills / "poteto-help" / "SKILL.md").read_text(encoding="utf-8")
            self.assertIn("'my-help'", help_md)
            self.assertIn("'show shortcuts'", help_md)
            self.assertEqual(help_md.count("'ayuda de comandos'"), 1)

            mode_md = (out_skills / "poteto-mode" / "SKILL.md").read_text(encoding="utf-8")
            self.assertIn("'my-mode'", mode_md)
            self.assertIn("'my fast mode'", mode_md)

            sheet = gen.render_cheatsheet(merged)
            self.assertIn("|/poteto-help|Command table & skill routing.|my-help|which command do I use|", sheet)
            self.assertIn("|/poteto-mode|Main orchestrator (22 playbooks).|my-mode|work on your own|", sheet)
            self.assertLessEqual(len(sheet.encode("utf-8")), gen.MAX_CHEATSHEET_BYTES)

    def test_02_unknown_slug_raises_value_error(self) -> None:
        base_rows = gen.load_aliases(gen.default_aliases_path())
        valid = {r["slug"] for r in base_rows}

        with tempfile.TemporaryDirectory() as tmp:
            bad = pathlib.Path(tmp) / "aliases.local.tsv"
            bad.write_text("nonexistent-skill\t'foo'\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                gen.load_local_aliases(bad, valid)

    def test_03_agent_sees_every_command_with_its_phrases(self) -> None:
        rows = gen.load_aliases(gen.default_aliases_path())
        self.assertEqual(len(rows), 36)
        for row in rows:
            skill = gen.render_skill_md(row)
            self.assertNotIn("disable-model-invocation", skill, row["slug"])
            self.assertIn("allow_implicit_invocation: true", gen.render_openai_yaml(row), row["slug"])
            description = next(line for line in skill.splitlines() if line.startswith("description:"))
            self.assertEqual(gen.read_phrases(description), {"es": row["es"], "en": row["en"]})
            # One phrase to show in the example and another to show that there is more than one way to say it.
            self.assertGreaterEqual(min(len(row["es"]), len(row["en"])), 2, row["slug"])

    def test_04_own_phrases_go_first_and_replace_the_same_one(self) -> None:
        row = {"slug": "tdd", "summary": "Test first.", "es": ["primero la prueba"], "en": ["Test first"]}
        [merged] = gen.merge_local_aliases([row], {"tdd": ["test first", "a la antigua", "test first"]})
        self.assertEqual(
            gen.build_description(merged),
            "Test first. Always open first, even for quick requests like 'test first', 'a la antigua', 'primero la prueba'.",
        )


if __name__ == "__main__":
    unittest.main()
