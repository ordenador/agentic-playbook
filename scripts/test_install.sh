#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMP_ROOT="$(mktemp -d)"
cleanup() {
  rm -rf "$TMP_ROOT"
}
trap cleanup EXIT

assert_eq() {
  local expected="$1"
  local actual="$2"
  local msg="$3"
  if [ "$expected" != "$actual" ]; then
    echo "FAIL: $msg (expected=$expected, actual=$actual)" >&2
    exit 1
  fi
}

assert_exists() {
  [ -e "$1" ] || { echo "FAIL: expected path to exist: $1" >&2; exit 1; }
}

assert_missing() {
  if [ -e "$1" ] || [ -L "$1" ]; then
    echo "FAIL: expected path to be absent: $1" >&2
    exit 1
  fi
}

# Build minimal offline upstream git fixture on branch main
FIXTURE_SRC="$TMP_ROOT/fixture-work"
FIXTURE_BARE="$TMP_ROOT/upstream-fixture.git"
mkdir -p "$FIXTURE_SRC/pstack/skills/poteto-mode"
printf '# Worker\nContract.\n' >"$FIXTURE_SRC/pstack/skills/poteto-mode/worker.md"

python3 -B - "$REPO_ROOT/pstack/aliases.tsv" "$FIXTURE_SRC/pstack/skills" <<'PY'
import csv, pathlib, sys
rows = csv.DictReader(open(sys.argv[1], encoding="utf-8"), delimiter="\t")
out = pathlib.Path(sys.argv[2])
for r in rows:
    d = out / r["upstream"]
    d.mkdir(parents=True, exist_ok=True)
    (d / "SKILL.md").write_text(f"---\nname: {r['upstream']}\n---\n# {r['upstream']}\n", encoding="utf-8")
PY

git -C "$FIXTURE_SRC" init -q -b main
git -C "$FIXTURE_SRC" config user.name "Test Fixture"
git -C "$FIXTURE_SRC" config user.email "fixture@example.invalid"
git -C "$FIXTURE_SRC" add .
git -C "$FIXTURE_SRC" commit -q -m "fixture"
FIXTURE_SHA="$(git -C "$FIXTURE_SRC" rev-parse HEAD)"
git clone -q --bare "$FIXTURE_SRC" "$FIXTURE_BARE"

TEST_LOCK="$TMP_ROOT/upstream.lock"
cat >"$TEST_LOCK" <<JSON
{
  "repo": "file://$FIXTURE_BARE",
  "path": "pstack",
  "commit_sha": "$FIXTURE_SHA",
  "commit_date": "2026-12-16T00:00:00Z"
}
JSON

# 1. --dry-run makes zero filesystem changes
H1="$TMP_ROOT/home1"
mkdir -p "$H1"
HOME="$H1" "$REPO_ROOT/install.sh" --dry-run >/dev/null
assert_missing "$H1/.agents"

# 2. Default install: atlas + deslop + narrate-qa only; does not create absent harness folders
H2="$TMP_ROOT/home2"
mkdir -p "$H2"
HOME="$H2" "$REPO_ROOT/install.sh" >/dev/null
assert_exists "$H2/.agents/skills/deslop/SKILL.md"
assert_exists "$H2/.agents/skills/narrate-qa/SKILL.md"
python3 -B "$H2/.agents/skills/atlas/scripts/atlas.py" "$REPO_ROOT/docs/atlas.json" --check >/dev/null
assert_missing "$H2/.agents/skills/visual-art-direction"
assert_missing "$H2/.agents/pstack"
assert_missing "$H2/.claude"
assert_missing "$H2/.gemini"
assert_missing "$H2/.config/opencode"
assert_missing "$H2/.copilot"

# 3. --art includes visual-art-direction
HOME="$H2" "$REPO_ROOT/install.sh" --art >/dev/null
assert_exists "$H2/.agents/skills/visual-art-direction/SKILL.md"

# 4. --pstack with present harnesses: each one gets all 39, and Codex users learn how to turn the phrases on
H4="$TMP_ROOT/home4"
mkdir -p "$H4/.claude" "$H4/.gemini/config" "$H4/.codex"
HOME="$H4" PSTACK_UPSTREAM_LOCK="$TEST_LOCK" "$REPO_ROOT/install.sh" --pstack >"$TMP_ROOT/codex.log"
grep -q 'omit_skill_descriptions = false' "$TMP_ROOT/codex.log"
assert_missing "$H4/.codex/config.toml"
assert_exists "$H4/.agents/pstack/adapter.md"
assert_exists "$H4/.agents/pstack/CHEATSHEET.md"
assert_exists "$H4/.agents/pstack/dag-router.py"
assert_exists "$H4/.agents/pstack/upstream/.upstream-source.json"

claude_count="$(find "$H4/.claude/skills" -mindepth 1 -maxdepth 1 | wc -l | tr -d ' ')"
gemini_count="$(find "$H4/.gemini/config/skills" -mindepth 1 -maxdepth 1 | wc -l | tr -d ' ')"
assert_eq "39" "$claude_count" "Claude should link all 3 core + 36 pstack skills"
assert_eq "39" "$gemini_count" "Antigravity should link all 3 core + 36 pstack skills"

printf '[features]\nomit_skill_descriptions = false\n' >"$H4/.codex/config.toml"
HOME="$H4" PSTACK_UPSTREAM_LOCK="$TEST_LOCK" "$REPO_ROOT/install.sh" --pstack >"$TMP_ROOT/codex.log"
if grep -q 'omit_skill_descriptions' "$TMP_ROOT/codex.log"; then
  echo "FAIL: the Codex note should disappear once the phrases are on" >&2
  exit 1
fi

# 5. Reinstall preserves edited overrides/models, skips foreign unowned skills (tdd, narrate-qa) and leaves them out of the summary
H5="$TMP_ROOT/home5"
mkdir -p "$H5/.claude" "$H5/.agents/skills/tdd" "$H5/.agents/skills/narrate-qa" "$H5/.agents/pstack"
printf 'name: tdd\n# custom foreign skill\n' >"$H5/.agents/skills/tdd/SKILL.md"
printf 'name: narrate-qa\n# custom foreign skill\n' >"$H5/.agents/skills/narrate-qa/SKILL.md"
printf 'CUSTOM_OVERRIDE=keep\n' >"$H5/.agents/pstack/overrides.md"
printf 'CUSTOM_MODEL=keep\n' >"$H5/.agents/pstack/models.md"

check_summary() {
  local wrappers="$1"
  shift
  HOME="$H5" PSTACK_UPSTREAM_LOCK="$TEST_LOCK" "$REPO_ROOT/install.sh" "$@" >"$TMP_ROOT/summary.log" 2>/dev/null
  assert_eq "  Core skills: atlas deslop" "$(grep 'Core skills' "$TMP_ROOT/summary.log")" "$*: summary should leave out the foreign core skill"
  assert_eq "$wrappers" "$(grep -o '[0-9]* of 36 wrappers [a-z ]*[a-z]' "$TMP_ROOT/summary.log")" "$*: summary should leave out the foreign wrapper"
}
check_summary "35 of 36 wrappers to install" --pstack --dry-run
check_summary "35 of 36 wrappers installed" --pstack
grep -q 'CUSTOM_OVERRIDE=keep' "$H5/.agents/pstack/overrides.md"
grep -q 'CUSTOM_MODEL=keep' "$H5/.agents/pstack/models.md"
# Keeping the preferences is not enough: the adapter has to send every command to read them.
assert_eq "1" "$(grep -c 'Read .*overrides\.md.* once per session' "$H5/.agents/pstack/adapter.md")" "adapter should ask to read overrides.md"
grep -q 'custom foreign skill' "$H5/.agents/skills/tdd/SKILL.md"
grep -q 'custom foreign skill' "$H5/.agents/skills/narrate-qa/SKILL.md"

# 6. Offline/clone failure leaves existing installed skills intact (stage-before-mutate)
set +e
HOME="$H5" PSTACK_UPSTREAM_LOCK="$TEST_LOCK" "$REPO_ROOT/install.sh" --pstack --upstream-repo "file://$TMP_ROOT/nonexistent.git" >/dev/null 2>&1
rc=$?
set -e
if [ "$rc" -eq 0 ]; then
  echo "FAIL: offline broken repo should exit non-zero" >&2
  exit 1
fi
assert_exists "$H5/.agents/skills/deslop/SKILL.md"
assert_exists "$H5/.agents/skills/poteto-mode/SKILL.md"

# 7. Local aliases overlay merges extra triggers into wrappers & CHEATSHEET.md
printf "slug\textra_triggers\npoteto-help\t'my-custom-help'\n" >"$H5/.agents/pstack/aliases.local.tsv"
HOME="$H5" PSTACK_UPSTREAM_LOCK="$TEST_LOCK" "$REPO_ROOT/install.sh" --pstack >/dev/null 2>&1
grep -q "'my-custom-help'" "$H5/.agents/skills/poteto-help/SKILL.md"
grep -q "|my-custom-help|" "$H5/.agents/pstack/CHEATSHEET.md"

# 8. --uninstall removes owned skills & symlinks, preserves foreign tdd, overrides & local aliases
HOME="$H5" "$REPO_ROOT/install.sh" --uninstall >"$TMP_ROOT/uninstall.log"
grep -Fq "$H5/.agents/pstack/upstream" "$TMP_ROOT/uninstall.log"
assert_missing "$H5/.agents/skills/deslop"
assert_missing "$H5/.agents/skills/poteto-mode"
assert_missing "$H5/.claude/skills/deslop"
assert_missing "$H5/.claude/skills/poteto-mode"
assert_exists "$H5/.agents/skills/tdd/SKILL.md"
grep -q 'CUSTOM_OVERRIDE=keep' "$H5/.agents/pstack/overrides.md"
grep -q "my-custom-help" "$H5/.agents/pstack/aliases.local.tsv"

echo "PASS: all 8 disposable-HOME installer tests succeeded."
