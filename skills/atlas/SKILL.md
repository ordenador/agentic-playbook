---
name: atlas
source: agentic-playbook
description: "Offline page with a product's architecture, capabilities and checked evidence. Always open first, even for quick requests like 'atlas del producto', 'arquitectura y capacidades', 'documentación interactiva'; 'product atlas', 'map this app'."
---

# Atlas

You write facts in `docs/atlas.json`. A script checks every citation, draws the map and builds `docs/atlas.html`. Never edit the HTML.

## 1. Read the product

- If `docs/atlas.json` exists, run step 3 with `--check` and update it. Otherwise copy this skill's `example.json`; it shows every field.
- Read entry points, deploy files, schemas and tests. A README is a lead, not evidence. List what the code contradicts in a `sections` table.
- Run the product locally with throwaway data when no test covers a claim. That is how you get a `checked`.
- `revision` is the main-branch commit you read.

## 2. Write the facts

- `layers`: 3-5 rows, from who asks to what is stored.
- `nodes`: 6-15 things that run, store or decide, not folders. `does_not` names the limit someone would assume away. Say so when nothing calls the code.
- `edges`: real calls, labeled with the protocol or action.
- `capabilities`: what a person can do, in their words.
- `flows`: 2-4 paths across existing edges.
- `deploy`: where it runs and what people notice if it fails.
- `sections`: tables for human decisions, alerts, terms or roadmap.

Maximum characters: node `name` 26, `tech` 28, `role` 60; edge `label` 24.

Every state carries its proof:

- `done`: `code` plus a separate `test`, or a dated `checked` with what you saw. A person can finish it where they use the product; an API without its screen is `progress`.
- `progress`: part of it works. `pending`: nothing usable yet. In both, `remaining` says what is missing.
- No proof found: use `progress` and list the missing proof.

Cite `path#text`, where the text is a function or test name, so a rename fails the check. Open each cited test: the script knows it exists, not that it proves the claim.

Write short sentences in the reader's language (`lang`: `es` or `en`).

## 3. Build and look

```bash
python3 ~/.agents/skills/atlas/scripts/atlas.py docs/atlas.json
```

`FAIL` means nothing was written. Correct the fact; if the proof is gone, lower the state. Then open the page, select one piece and one flow, and repeat at phone width.

## 4. Keep it true

- `--check` fails on broken citations or an old page. For CI, copy `scripts/` into the repository.
- `review:` lists cited files that changed after `revision`. Read them and correct the JSON before you move `revision`.

## 5. Share

Leave out secrets, internal hosts, customer names and personal data. If the repository holds a secret, tell the owner to replace it, without repeating it. Publishing is external: ask first, and keep a private product's atlas behind its login.

Report the counts, what is missing and any claim you could not prove.
