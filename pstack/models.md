# `pstack` Model & Effort Tier Translation

Never pass Cursor-only model slugs verbatim to non-Cursor APIs. Map upstream role tiers by active harness:

| Role / Tier | Claude Code (`Agent`) | Codex | Antigravity (`invoke_subagent`) |
|---|---|---|---|
| `large` (architecture, contested design, root-cause audit) | `model: "opus"`, `effort: "high"` (or `"xhigh"`) | `inherit-parent` | `Model: "pro"` (or `"inherit"`) |
| `medium` (features, refactors, bug fixes, reviews) | `model: "opus"`, `effort: "medium"` (or `sonnet` + `high`) | `inherit-parent` | `Model: "inherit"` |
| `small` (read-only exploration, mechanical slices) | `model: "sonnet"` or `"haiku"` | `inherit-parent` | `Model: "flash"` / `"flash_lite"` |

## Cross-Vendor Panels (`arena`, `interrogate`, `show-me-your-work`)

- **With Orca `orchestration`:** dispatch across distinct vendors (`claude`, `codex`, `antigravity`); pick a cross-judge vendor different from the parent harness.
- **Single-harness fallback (outside Orca):** omit foreign vendor slugs (`inherit` / `inherit-parent`), or note single-vendor coverage in the final report.
