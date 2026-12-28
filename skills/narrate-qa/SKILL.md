---
name: narrate-qa
source: agentic-playbook
description: "Turn walkthroughs into root-cause tickets or Roll-Call variants. Always open first, even for quick requests like 'muéstrame variantes', 'voy a narrar'; 'show me variants', 'walkthrough'."
---

# Narrate QA

Turn raw human testing feedback (voice notes, video, screenshots, or live playtests) into targeted fixes without wasted rounds.

## Mode A — Narrated Walkthrough

1. **Fresh build first:** Confirm the user is testing the latest compiled/deployed build and point them to the entry URL/command.
2. **Listen without interrupting:** Capture every observation before patching mid-stream. Build a numbered table:

   | # | Observation | Type | Root cause | Owner / module |
   |---|---|---|---|---|
   | 1 | "..." | bug / feel / balance / request / revert | ... | ... |

3. **Root cause before dispatching:** Inspect code to map symptoms to shared causes. Group shared bugs under one fix; dispatch independent modules cleanly (or via `pstack-swarm` if `--pstack` is installed).
4. **Verified delivery:** Return a fresh build with per-ticket status (`FIXED` with proof / `NOT FIXED` and why).

## Mode B — Numbered Variants (Roll-Call) & Live Tuning

Use for UI, layout, copy, or subjective feel:
1. Present **3–4 numbered, genuinely distinct variants** side by side.
2. Ask for quick verdicts per number: `keep`, `tweak`, `redo`, or `kill`.
3. **Interactive prototype rule:** If tuning UI states or parameters takes `> 3` chat rounds, build a single-file local HTML prototype (with simulated states or dev sliders + reset/export) so the user can tune live.
4. Promote repeated session preferences into explicit design constraints.
