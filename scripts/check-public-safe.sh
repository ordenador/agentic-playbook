#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

python3 -B - "$REPO_ROOT" "$@" <<'PY'
import argparse
import os
import pathlib
import re
import subprocess
import sys

parser = argparse.ArgumentParser(
    prog="check-public-safe.sh",
    description="Look for secrets, personal emails, home paths and AI signatures before publishing. "
    "Add your own regular expressions, one per line, in ~/.agents/private-denylist.txt "
    "(or the file named by PUBLIC_SAFE_DENYLIST_FILE) and in "
    "info/playbook-private/denylist.txt inside the shared Git folder.",
)
parser.add_argument("--history", action="store_true", help="also scan all locally available Git refs")
args = parser.parse_args(sys.argv[2:])
root = pathlib.Path(sys.argv[1])

FORBIDDEN_PATTERNS = [
    ("user_home_path", re.compile(r"/[U]sers/", re.IGNORECASE)),
    ("ai_trailer_1", re.compile(r"Co-Authored-" + r"By:", re.IGNORECASE)),
    ("ai_trailer_2", re.compile(r"Generated " + r"with ", re.IGNORECASE)),
    ("key_openai", re.compile(r"\bsk-[A-Za-z0-9_-]{16,}")),
    ("key_github", re.compile(r"\b(?:gh[pousr]|github_pat)_[A-Za-z0-9_]{16,}")),
    ("key_aws", re.compile(r"\b(?:AKIA|ASIA)[A-Z0-9]{16}")),
    ("key_slack", re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{16,}")),
    ("private_key", re.compile(r"-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----")),
    ("key_google", re.compile(r"\bAIza[A-Za-z0-9_-]{16,}")),
    ("personal_email", re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")),
    ("private_report_label", re.compile(r"Informe [p]rivado", re.IGNORECASE)),
    ("draft_marker", re.compile(r"Borrador [e]ditable|Etapa [0]|LINK_GITHUB_[P]AGES")),
    ("unshipped_local_ref", re.compile(r"global-core\.md|/Applications/Orca\.app")),
]

denylist_env = os.environ.get("PUBLIC_SAFE_DENYLIST_FILE")
denylist_path = (
    pathlib.Path(denylist_env).expanduser()
    if denylist_env
    else (pathlib.Path.home() / ".agents/private-denylist.txt")
)
denylist_paths = [denylist_path]
if (root / ".git").exists():
    common = subprocess.check_output(
        ["git", "rev-parse", "--git-common-dir"], cwd=root, text=True
    ).strip()
    denylist_paths.append(root / common / "info/playbook-private/denylist.txt")
for denylist_path in denylist_paths:
    if not denylist_path.is_file():
        continue
    for idx, raw in enumerate(denylist_path.read_text(encoding="utf-8", errors="replace").splitlines(), start=1):
        pat = raw.strip()
        if not pat or pat.startswith("#"):
            continue
        FORBIDDEN_PATTERNS.append((f"local_denylist_{idx}", re.compile(pat, re.IGNORECASE)))

SKIP_EXTS = {".mp4", ".png", ".jpg", ".jpeg", ".webp", ".pdf", ".woff2", ".ico"}
FORBIDDEN_ASSET_EXTS = {".pdf", ".png"}
ALLOWED_EMAILS = {"local@example.invalid", "fixture@example.invalid"}

hits = []
scanned = 0

def scan(rel, text):
    for lineno, line in enumerate(text.splitlines(), start=1):
        for label, pat in FORBIDDEN_PATTERNS:
            for m in pat.finditer(line):
                val = m.group(0)
                if label == "personal_email" and (val in ALLOWED_EMAILS or val.endswith("@users.noreply.github.com")):
                    continue
                hits.append(f"{rel}:{lineno}: [{label}] <redacted:{len(val)}chars>")

for req in ("LICENSE", "THIRD_PARTY_NOTICES.md"):
    if not (root / req).is_file():
        hits.append(f"{req}: missing required public release file")

for path in sorted(root.rglob("*")):
    if not path.is_file():
        continue
    rel = path.relative_to(root)
    if {".git", "__pycache__"}.intersection(rel.parts):
        continue
    if path.suffix.lower() == ".jsonl":
        hits.append(f"{rel}: keep individual benchmark runs outside the repository")
        continue
    if path.suffix.lower() in FORBIDDEN_ASSET_EXTS:
        hits.append(f"{rel}: forbidden heavy asset extension {path.suffix}")
        continue
    if path.suffix.lower() in SKIP_EXTS:
        continue
    scanned += 1
    text = path.read_text(encoding="utf-8", errors="replace")
    scan(rel, text)

if args.history:
    def git(*cmd):
        return subprocess.check_output(["git", *cmd], cwd=root).decode("utf-8", "replace")

    scan("commits", git("log", "--all", "--format=fuller"))
    for entry in git("rev-list", "--objects", "--all").splitlines():
        oid, _, name = entry.partition(" ")
        if not name:
            continue
        scan(oid[:12], name)
        if pathlib.Path(name).suffix.lower() in SKIP_EXTS:
            continue
        if git("cat-file", "-t", oid).strip() == "blob":
            scan(f"{oid[:12]}:{name}", git("cat-file", "blob", oid))
            scanned += 1

if hits:
    print(f"FAIL: {len(hits)} public-safety issue(s) found:", file=sys.stderr)
    for h in hits:
        print("  " + h, file=sys.stderr)
    sys.exit(1)

print(f"PASS: 0 public-safety issues found across {scanned} text files.")
PY
