#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_SKILLS="$SCRIPT_DIR/skills"
PSTACK_SRC="$SCRIPT_DIR/pstack"
LOCK_FILE="${PSTACK_UPSTREAM_LOCK:-$PSTACK_SRC/upstream.lock}"

AGENTS_HOME="$HOME/.agents"
TARGET_AGENTS="$AGENTS_HOME/skills"
PSTACK_HOME="$AGENTS_HOME/pstack"
UPSTREAM_DIR="$PSTACK_HOME/upstream"

TARGET_CLAUDE="$HOME/.claude/skills"
TARGET_GEMINI="$HOME/.gemini/config/skills"
TARGET_OPENCODE="$HOME/.config/opencode/skills"
TARGET_COPILOT="$HOME/.copilot/skills"

MODE="install"
DRY_RUN=0
WITH_PSTACK=0
UPDATE_UPSTREAM=0
WITH_ART=0
ALL_LINKS=0
UPSTREAM_REPO_OVERRIDE=""

usage() {
  cat <<'EOF'
Usage: ./install.sh [options]
  --dry-run                Print planned actions without changing $HOME
  --uninstall              Remove skills owned by agentic-playbook
  --art                    Include optional visual-art-direction skill
  --pstack                 Stage, verify, and install pstack adapter + 36 wrappers
  --update                 With --pstack: fetch upstream main instead of pinned SHA
  --all-links              Link all 36 pstack skills (not just 8 auto-trigger) to Antigravity/OpenCode/Copilot
  --upstream-repo <url>    Override upstream git URL (testing or mirrors)
  -h, --help               Show this help
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    --uninstall) MODE="uninstall" ;;
    --pstack) WITH_PSTACK=1 ;;
    --update) UPDATE_UPSTREAM=1 ;;
    --art) WITH_ART=1 ;;
    --all-links) ALL_LINKS=1 ;;
    --upstream-repo)
      shift
      [ $# -gt 0 ] || { echo "Missing value for --upstream-repo" >&2; exit 2; }
      UPSTREAM_REPO_OVERRIDE="$1"
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
  shift
done

run_cmd() {
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "[dry-run] $*"
  else
    "$@"
  fi
}

is_owned_skill() {
  local dir="$1"
  [ -f "$dir/SKILL.md" ] && grep -Eq '^source:[[:space:]]*agentic-playbook[[:space:]]*$' "$dir/SKILL.md"
}

remove_owned_symlink() {
  local link_path="$1"
  local skill_name="$2"
  if [ -L "$link_path" ]; then
    local target
    target="$(readlink "$link_path" || true)"
    case "$target" in
      *"/.agents/skills/$skill_name"|"../../.agents/skills/$skill_name"|"../../../.agents/skills/$skill_name")
        run_cmd rm -f "$link_path"
        ;;
    esac
  fi
}

if [ "$MODE" = "uninstall" ]; then
  removed=0
  if [ -d "$TARGET_AGENTS" ]; then
    for skill_dir in "$TARGET_AGENTS"/*; do
      [ -d "$skill_dir" ] || continue
      skill_name="$(basename "$skill_dir")"
      if is_owned_skill "$skill_dir"; then
        remove_owned_symlink "$TARGET_CLAUDE/$skill_name" "$skill_name"
        remove_owned_symlink "$TARGET_GEMINI/$skill_name" "$skill_name"
        remove_owned_symlink "$TARGET_OPENCODE/$skill_name" "$skill_name"
        remove_owned_symlink "$TARGET_COPILOT/$skill_name" "$skill_name"
        run_cmd rm -rf "$skill_dir"
        echo "Removed $skill_name"
        removed=$((removed + 1))
      else
        echo "Preserved foreign skill: $skill_name"
      fi
    done
  fi
  if [ -d "$PSTACK_HOME/upstream" ]; then
    echo "Kept downloaded workflows in $PSTACK_HOME/upstream. Review $PSTACK_HOME before removing any files."
  fi
  echo "Uninstall complete ($removed owned skill(s) processed). User overrides/models/local aliases in $PSTACK_HOME were preserved."
  exit 0
fi

discover_core_skills() {
  local dir name
  for dir in "$SOURCE_SKILLS"/*; do
    [ -f "$dir/SKILL.md" ] || continue
    name="$(basename "$dir")"
    if [ "$name" = "visual-art-direction" ] && [ "$WITH_ART" -eq 0 ]; then
      continue
    fi
    echo "$name"
  done
}

can_install_skill() {
  local dst="$TARGET_AGENTS/$1"
  if [ -L "$dst" ]; then
    echo "WARN: skipping existing symlink at $dst" >&2
    return 1
  fi
  if [ -e "$dst" ] && ! is_owned_skill "$dst"; then
    echo "WARN: skipping existing foreign skill at $dst (missing 'source: agentic-playbook')" >&2
    return 1
  fi
}

install_skill_dir() {
  local src="$1"
  local name="$2"
  local dst="$TARGET_AGENTS/$name"
  can_install_skill "$name" || return 1
  run_cmd rm -rf "$dst"
  run_cmd cp -R "$src" "$dst"
  return 0
}

link_skill_to_harnesses() {
  local skill="$1"
  local link_non_claude="$2"
  local dst="$TARGET_AGENTS/$skill"

  if [ "$DRY_RUN" -eq 0 ] && [ -d "$dst" ] && ! is_owned_skill "$dst"; then
    return 0
  fi

  link_one() {
    local base_dir="$1"
    local skills_dir="$2"
    local rel_target="$3"
    if [ -d "$base_dir" ]; then
      run_cmd mkdir -p "$skills_dir"
      if [ -e "$skills_dir/$skill" ] && [ ! -L "$skills_dir/$skill" ]; then
        echo "WARN: skipping non-symlink existing path $skills_dir/$skill" >&2
      else
        run_cmd ln -sfn "$rel_target" "$skills_dir/$skill"
      fi
    fi
  }

  link_one "$HOME/.claude" "$TARGET_CLAUDE" "../../.agents/skills/$skill"
  if [ "$link_non_claude" -eq 1 ]; then
    link_one "$HOME/.gemini/config" "$TARGET_GEMINI" "../../../.agents/skills/$skill"
    link_one "$HOME/.config/opencode" "$TARGET_OPENCODE" "../../../.agents/skills/$skill"
    link_one "$HOME/.copilot" "$TARGET_COPILOT" "../../.agents/skills/$skill"
  fi
}

CORE_SKILLS=()
while IFS= read -r s; do
  [ -n "$s" ] && CORE_SKILLS+=("$s")
done < <(discover_core_skills)

STAGE_DIR=""
# shellcheck disable=SC2317,SC2329
cleanup() {
  if [ -n "$STAGE_DIR" ] && [ -d "$STAGE_DIR" ]; then
    rm -rf "$STAGE_DIR"
  fi
}
trap cleanup EXIT

PSTACK_STAGE_SKILLS=""
PSTACK_STAGE_SHEET=""
PSTACK_STAGE_UPSTREAM=""
PSTACK_META_JSON=""
PSTACK_IMPLICIT_LIST=""
PSTACK_ALL_LIST=""

if [ "$WITH_PSTACK" -eq 1 ]; then
  command -v python3 >/dev/null 2>&1 || { echo "ERROR: python3 is required for --pstack" >&2; exit 1; }
  command -v git >/dev/null 2>&1 || { echo "ERROR: git is required for --pstack" >&2; exit 1; }

  read -r LOCK_REPO LOCK_SUBDIR LOCK_SHA <<<"$(python3 -B -c '
import json, pathlib, sys
d = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
print(d["repo"], d["path"], d["commit_sha"])
' "$LOCK_FILE")"

  UPSTREAM_REPO="${UPSTREAM_REPO_OVERRIDE:-$LOCK_REPO}"

  if [ "$DRY_RUN" -eq 1 ]; then
    echo "[dry-run] stage upstream from $UPSTREAM_REPO (update=$UPDATE_UPSTREAM, sha=$LOCK_SHA) and verify with pstack/gen.py"
  else
    STAGE_DIR="$(mktemp -d)"
    STAGE_REPO="$STAGE_DIR/repo"
    git init -q "$STAGE_REPO"
    git -C "$STAGE_REPO" remote add origin "$UPSTREAM_REPO"
    git -C "$STAGE_REPO" sparse-checkout init --cone
    git -C "$STAGE_REPO" sparse-checkout set "$LOCK_SUBDIR"

    if [ "$UPDATE_UPSTREAM" -eq 1 ]; then
      GIT_TERMINAL_PROMPT=0 git -C "$STAGE_REPO" fetch --depth 1 origin main
      git -C "$STAGE_REPO" checkout -q FETCH_HEAD
    else
      if ! GIT_TERMINAL_PROMPT=0 git -C "$STAGE_REPO" fetch --depth 1 origin "$LOCK_SHA" 2>/dev/null; then
        GIT_TERMINAL_PROMPT=0 git -C "$STAGE_REPO" fetch origin "$LOCK_SHA"
      fi
      git -C "$STAGE_REPO" checkout -q "$LOCK_SHA"
    fi

    PSTACK_STAGE_UPSTREAM="$STAGE_REPO/$LOCK_SUBDIR"
    python3 -B "$PSTACK_SRC/gen.py" --verify-upstream "$PSTACK_STAGE_UPSTREAM"

    PSTACK_STAGE_SKILLS="$STAGE_DIR/gen-skills"
    PSTACK_STAGE_SHEET="$STAGE_DIR/CHEATSHEET.md"
    LOCAL_ALIASES_FILE="$PSTACK_HOME/aliases.local.tsv"
    if [ -f "$LOCAL_ALIASES_FILE" ]; then
      python3 -B "$PSTACK_SRC/gen.py" \
        --local-aliases "$LOCAL_ALIASES_FILE" \
        --out-skills "$PSTACK_STAGE_SKILLS" \
        --out-cheatsheet "$PSTACK_STAGE_SHEET"
    else
      python3 -B "$PSTACK_SRC/gen.py" \
        --out-skills "$PSTACK_STAGE_SKILLS" \
        --out-cheatsheet "$PSTACK_STAGE_SHEET"
    fi

    RESOLVED_SHA="$(git -C "$STAGE_REPO" log -1 --format='%H')"
    RESOLVED_DATE="$(git -C "$STAGE_REPO" log -1 --format='%cI')"
    PSTACK_META_JSON="$STAGE_DIR/.upstream-source.json"
    python3 -B - "$PSTACK_META_JSON" "$UPSTREAM_REPO" "$LOCK_SUBDIR" "$RESOLVED_SHA" "$RESOLVED_DATE" <<'PY'
import json, pathlib, sys
from datetime import datetime, timezone
out, repo, subdir, sha, cdate = sys.argv[1:6]
payload = {
    "repo": repo,
    "path": subdir,
    "commit_sha": sha,
    "commit_date": cdate,
    "synced_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
}
pathlib.Path(out).write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
PY
  fi

  PSTACK_IMPLICIT_LIST="$(python3 -B "$PSTACK_SRC/gen.py" --list-implicit)"
  PSTACK_ALL_LIST="$(python3 -B "$PSTACK_SRC/gen.py" --list-all)"
fi

run_cmd mkdir -p "$TARGET_AGENTS"

installed_core=""
for skill in "${CORE_SKILLS[@]}"; do
  if install_skill_dir "$SOURCE_SKILLS/$skill" "$skill"; then
    link_skill_to_harnesses "$skill" 1
    installed_core="$installed_core $skill"
  fi
done

wrappers_total=0
wrappers_installed=0

if [ "$WITH_PSTACK" -eq 1 ]; then
  run_cmd mkdir -p "$PSTACK_HOME"
  run_cmd cp "$PSTACK_SRC/adapter.md" "$PSTACK_HOME/adapter.md"
  run_cmd cp "$PSTACK_SRC/dag-router.py" "$PSTACK_HOME/dag-router.py"
  run_cmd chmod +x "$PSTACK_HOME/dag-router.py"

  if [ ! -e "$PSTACK_HOME/overrides.md" ]; then
    run_cmd cp "$PSTACK_SRC/overrides.example.md" "$PSTACK_HOME/overrides.md"
  fi
  if [ ! -e "$PSTACK_HOME/models.md" ]; then
    run_cmd cp "$PSTACK_SRC/models.md" "$PSTACK_HOME/models.md"
  fi

  if [ "$DRY_RUN" -eq 1 ]; then
    echo "[dry-run] install CHEATSHEET.md and verified upstream to $UPSTREAM_DIR"
    while IFS= read -r slug; do
      [ -n "$slug" ] || continue
      wrappers_total=$((wrappers_total + 1))
      can_install_skill "$slug" || continue
      wrappers_installed=$((wrappers_installed + 1))
      is_imp=0
      if grep -qx "$slug" <<<"$PSTACK_IMPLICIT_LIST"; then
        is_imp=1
      fi
      non_claude=0
      if [ "$is_imp" -eq 1 ] || [ "$ALL_LINKS" -eq 1 ]; then
        non_claude=1
      fi
      echo "[dry-run] install pstack wrapper $slug (non-claude-link=$non_claude)"
    done <<<"$PSTACK_ALL_LIST"
  else
    cp "$PSTACK_STAGE_SHEET" "$PSTACK_HOME/CHEATSHEET.md"
    UPSTREAM_TMP="$PSTACK_HOME/upstream.tmp"
    rm -rf "$UPSTREAM_TMP"
    mkdir -p "$UPSTREAM_TMP"
    cp -R "$PSTACK_STAGE_UPSTREAM"/. "$UPSTREAM_TMP"/
    cp "$PSTACK_META_JSON" "$UPSTREAM_TMP/.upstream-source.json"
    rm -rf "$UPSTREAM_DIR"
    mv "$UPSTREAM_TMP" "$UPSTREAM_DIR"

    while IFS= read -r slug; do
      [ -n "$slug" ] || continue
      wrappers_total=$((wrappers_total + 1))
      if install_skill_dir "$PSTACK_STAGE_SKILLS/$slug" "$slug"; then
        wrappers_installed=$((wrappers_installed + 1))
        non_claude=0
        if [ "$ALL_LINKS" -eq 1 ] || grep -qx "$slug" <<<"$PSTACK_IMPLICIT_LIST"; then
          non_claude=1
        fi
        link_skill_to_harnesses "$slug" "$non_claude"
      fi
    done <<<"$PSTACK_ALL_LIST"
  fi
fi

echo "Install summary ($TARGET_AGENTS):"
echo "  Core skills:${installed_core:- none}"
status="installed"
[ "$DRY_RUN" -eq 1 ] && status="to install"
local_note=""
[ -f "$PSTACK_HOME/aliases.local.tsv" ] && local_note="; local aliases applied"
[ "$WITH_PSTACK" -eq 1 ] && echo "  pstack: adapter + $wrappers_installed of $wrappers_total wrappers $status (non-claude links: $([ "$ALL_LINKS" -eq 1 ] && echo 'all' || echo 'auto-trigger only')${local_note})"
exit 0
