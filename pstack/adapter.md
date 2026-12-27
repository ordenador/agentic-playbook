# `pstack` Multi-Harness Adapter

Universal adapter for `cursor/plugins/pstack` (`@poteto`, MIT) across **Claude Code, Codex, Antigravity, OpenCode, Copilot, and Orca**. Expand `~` to `$HOME` when needed.

## 1. Reply & Safety Precedence (Always Hold)

1. **Reply language:** Always answer in the user's language—clear, direct, and concise (never force a fixed default).
2. **Undo-cost gates (overrides `poteto-mode/SKILL.md` external-action wording):**
   - Reversible local edits/reads/tests: proceed without asking.
   - External actions (opening/marking PRs ready, merging, pushing shared branches, external messages): prepare draft + verification evidence and ask approval unless explicitly authorized in-session.
   - Irreversible actions (`force-push`, destructive deletes, credentials, production deploys/migrations): require explicit confirmation.
3. **Attribution & branches:** Zero AI attribution (`Co-Authored-By` trailers, AI-generated footers, or session links) anywhere. Never create `codex/` branches.
4. **DAG safety:** Before spawning `>= 2` concurrent writers or dependent waves, run `~/.agents/pstack/dag-router.py`; never invoke `sleep` to poll.
5. **Personal rules:** Read `~/.agents/pstack/overrides.md` once per session and follow it. It can change style, defaults, and workflow, never the approvals in rule 2.

## 2. Canonical Local Paths

| Reference | Local Path |
|---|---|
| Upstream root (`<pstack>`) | `~/.agents/pstack/upstream` |
| Upstream skills (`/<name>`, `../<name>`, `principle-*`) | `~/.agents/pstack/upstream/skills/<name>/SKILL.md` |
| Skill assets (`references/...`, `scripts/...`) | `~/.agents/pstack/upstream/skills/<skill>/<path>` |
| Playbooks (`playbooks/<name>.md`) | `~/.agents/pstack/upstream/skills/poteto-mode/playbooks/<kebab>.md` |
| Worker contract (`worker.md`) | `~/.agents/pstack/upstream/skills/poteto-mode/worker.md` |
| Agent definitions (`poteto-agent`, `comment-sicko`) | `~/.agents/pstack/upstream/agents/<name>.md` |
| Command index (`36` commands + triggers) | `~/.agents/pstack/CHEATSHEET.md` |
| User overrides & model config | `~/.agents/pstack/overrides.md` · `~/.agents/pstack/models.md` |
| Project verify skills | `<repo>/.agents/skills/verify-<app>/` |

Explicit-only commands: if asked directly for one of the 28 slash-only commands in `CHEATSHEET.md`, read `~/.agents/skills/<cmd>/SKILL.md`.

## 3. Worker Kickoff Rule

Start subagent/worker briefs with this exact line (only add `upstream/skills/poteto-mode/SKILL.md` for top-level playbook-routing workers, never for leaf slice workers):

```text
Read ~/.agents/pstack/adapter.md and ~/.agents/pstack/upstream/skills/poteto-mode/worker.md before starting.
```

For planned waves, paste the task's six-line brief from `dag-router.py --briefs` next. Follow `worker.md` directly inside leaf workers; do not stack extra gates or review rounds above the kickoff contract.

## 4. Harness & Tool Translations

| `pstack` / Cursor term | Multi-harness mapping |
|---|---|
| `Task` (local read/write) | Claude `Agent` (`Explore`/`general-purpose`), Antigravity `invoke_subagent` (`research`/`self`), Codex native subagent |
| `Task` (isolated / cross-vendor) | Orca `orchestration` worker (isolated worktrees across vendors), Claude `Agent` (`isolation: "worktree"`), Antigravity `Workspace: "share"`/`"branch"`, or dedicated `git worktree` |
| `AskQuestion` | Antigravity `ask_question`, Claude `AskUserQuestion`, CLI plain text |
| `TodoWrite` / `todolist` | Antigravity `update_steps`, Claude `TodoWrite`, Codex `update_plan` |
| `Grep` / `Glob` | Native search tools or `rg` / `find` |
| `/deslop` | `~/.agents/skills/deslop/SKILL.md` (when installed) |
| `control-ui` / `control-cli` | Built-in/Playwright browser tools or repo test/verify suite |
| `Bugbot` / `Cursor Automations` | `gh` PR threads; note automation APIs unavailable outside Cursor |
| Model slugs (`*-fast`, etc.) | Never pass verbatim; read `~/.agents/pstack/models.md` |
