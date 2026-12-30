# Agentic Playbook

A page in Spanish and English, and 40 commands for coding agents.

- **Phrases and descriptions** live in `pstack/aliases.tsv` for the 36 pstack commands and in `skills/<name>/SKILL.md` for the four original skills. After a change, `python3 -B scripts/catalog.py` rewrites `data/commands.js`.
- **Examples on the page** live in `data/examples.js`, with their texts in both languages, and in `scenes.js`, with their animations.
- **The architecture map** lives in `docs/atlas.json`. After a change, `python3 -B skills/atlas/scripts/atlas.py docs/atlas.json` rewrites `docs/atlas.html`.

Each description fits in 200 characters, phrases included, and the 40 together in 8,000 bytes. If a phrase doesn't fit, replace another one and say which.

Before you finish, run every step in `.github/workflows/ci.yml`. They take seconds.
