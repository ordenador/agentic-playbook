from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest


class SkillNames(unittest.TestCase):
    def test_only_the_exposed_name_is_reserved(self):
        root = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            for path in ("scripts/lint-skills.py", "pstack/gen.py", "pstack/aliases.tsv"):
                (work / path).parent.mkdir(exist_ok=True)
                shutil.copyfile(root / path, work / path)

            def lint():
                return subprocess.run(
                    [sys.executable, "-B", "scripts/lint-skills.py"],
                    cwd=work, capture_output=True, text=True,
                )

            aliases = work / "pstack/aliases.tsv"
            original = aliases.read_text(encoding="utf-8")
            for slug in ("pstack-swarm", "swarm", "plan", "grill-me", "plan-tests"):
                with self.subTest(slug=slug):
                    aliases.write_text(original.replace("pstack-swarm\t", slug + "\t", 1), encoding="utf-8")
                    result = lint()
                    if slug in {"swarm", "plan", "grill-me"}:
                        self.assertNotEqual(result.returncode, 0)
                        self.assertIn(f"Reserved command name: /{slug}", result.stderr)
                    else:
                        self.assertEqual(result.returncode, 0, result.stderr)
