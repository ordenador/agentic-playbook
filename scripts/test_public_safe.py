import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


class PublicSafety(unittest.TestCase):
    def test_secrets(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "scripts").mkdir()
            check = shutil.copy(Path(__file__).with_name("check-public-safe.sh"), root / "scripts")
            for name in ("LICENSE", "THIRD_PARTY_NOTICES.md"):
                (root / name).touch()
            secrets = [
                "sk-" + "ant-" + "a" * 40,
                "sk-" + "proj-" + "a" * 40,
                "github_" + "pat_" + "a" * 82,
                "gh" + "o_" + "a" * 36,
                "AK" + "IA" + "A" * 16,
                "xox" + "b-" + "1234567890-" * 2 + "a" * 24,
                "-----BEGIN " + "PRIVATE KEY-----",
            ]
            sample = root / "sample"
            sample.write_text("\n".join(secrets))

            def scan(*args):
                return subprocess.run([check, *args], capture_output=True, text=True,
                                      env=dict(os.environ, HOME=directory, PUBLIC_SAFE_DENYLIST_FILE=""))

            result = scan()
            for i, secret in enumerate(secrets, 1):
                with self.subTest(line=i):
                    self.assertIn(f"sample:{i}:", result.stderr)
                    self.assertNotIn(secret, result.stderr)
            self.assertEqual(result.returncode, 1)

            def git(*args):
                subprocess.run(["git", "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
                                *args], cwd=root, check=True, capture_output=True)

            git("init")
            git("add", "sample")
            git("commit", "-m", "fixture")
            sample.write_text("clean")
            git("commit", "-am", "clean")
            cache = root / "scripts/__pycache__"
            cache.mkdir()
            (cache / "test.pyc").write_text("\n".join(secrets))
            self.assertEqual(scan().returncode, 0)
            history = scan("--history")
            self.assertEqual(history.returncode, 1)
            self.assertEqual(history.stderr.count("sample:"), len(secrets))
