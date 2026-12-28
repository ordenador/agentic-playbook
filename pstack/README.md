# `pstack` Multi-Harness Adapter

Optional `--pstack` layer bridging Lauren Tan's [`cursor/plugins/pstack`](https://github.com/cursor/plugins/tree/main/pstack) (MIT) to **Claude Code, Codex, Antigravity, OpenCode, Copilot, and Orca**.

## Design

- **Single source of truth (`aliases.tsv` → `gen.py`):** 36 wrapper definitions live in [`aliases.tsv`](aliases.tsv) and are generated at install time (`--pstack`), alongside a compact `<= 3.5 KB` index at `~/.agents/pstack/CHEATSHEET.md`.
- **Commands start from plain words:** each description ends with the command's Spanish and English phrases, so nobody has to type a slash. The agent reads all 40 descriptions in every session. `scripts/lint-skills.py` keeps them under 8 KB, and each one under 200 characters, where Claude Code cuts them when many skills are installed ([decision](../adr/ADR-002-comandos-con-tus-palabras.md), [results](../docs/EVIDENCE.md#7-commands-from-plain-words--december-28-2026)).
- **Lean adapter (`adapter.md` ≤ 4 KB):** replaces per-session multi-file preamble; leaf workers load only `adapter.md` + `upstream/skills/poteto-mode/worker.md`.
- **Pinned upstream (`upstream.lock`):** `install.sh --pstack` clones the exact pinned SHA from [`upstream.lock`](upstream.lock), verifies all targets with `gen.py --verify-upstream` in a staging directory, and only then updates `~/.agents/pstack/`. Pass `--pstack --update` to fetch `main` and refresh `.upstream-source.json`.

## Per-Harness Notes

| Harness | Where it reads the commands | Plain words |
|---|---|---|
| **Claude Code** | Symlinks in `~/.claude/skills/` | On by default. `/<command>` works too |
| **Codex** | `~/.agents/skills/` | Since CLI 0.176 the agent [only sees names](https://learn.chatgpt.com/docs/build-skills.md). Add `omit_skill_descriptions = false` under `[features]` in `~/.codex/config.toml`, or type `$<command>` |
| **Antigravity / OpenCode / Copilot** | Symlinks in the folders you already have | Up to each tool. I only tested Claude Code and Codex |

## Deterministic DAG & Collision Planner (`dag-router.py`)

Zero-token validator run before dispatching `>= 2` concurrent writers or staged dependencies:

```bash
python3 -B pstack/dag-router.py <<'JSON'
{
  "goal": "Generate 3 assets (2 -> 1)",
  "tasks": [
    {"id": "a1", "writes": ["out/1.webp"]},
    {"id": "a2", "writes": ["out/2.webp"]},
    {"id": "b1", "depends_on": ["a1", "a2"], "writes": ["out/3.webp"]}
  ]
}
JSON
```

- Uses Kahn topological waves, lexical prefix collision detection (rejecting `..` traversal and absolute paths), and `exclusive_resources` locking (`port:*`, `db:*`, `browser:*`) even with `worktree_isolated: true`.
- Keeps one agent, with any profile, when a task is `coupled: true` or when each task waits for the previous one (`A -> B -> C`).
- Warns, without blocking, when a writing task has no `verify` (a command or an observable result).
- `--briefs` adds a six-line brief per task (goal, inputs, writes, skill, done check, next). It is built from the plan with 0 LLM tokens. Optional task fields: `title`, `inputs`, `skill`, `verify`.
- Reads the plan's `profile` (`efficient|frugal|speed`, default `efficient`); `--profile` overrides it. Supports explicit operator ceilings `--max-writers N` / `--max-readers N`.

## Personal Aliases (`~/.agents/pstack/aliases.local.tsv`)

Add custom personal trigger phrases outside git by creating `~/.agents/pstack/aliases.local.tsv`:

```tsv
slug	extra_triggers
poteto-help	'my-help', 'show shortcuts'
```

`install.sh --pstack` automatically merges these phrases during wrapper and cheatsheet generation without modifying tracked repo files, and `--uninstall` preserves your local file.

