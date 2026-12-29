# Third-Party Notices

This project includes an adapter, multi-harness wrapper generator, and documentation referencing third-party open-source workflows and public references:

1. **`cursor/plugins/pstack` by Lauren Tan (`@poteto`)**
   - Source: <https://github.com/cursor/plugins/tree/main/pstack>
   - License: MIT
   - Role here: Upstream skills, playbooks, and worker contract mirrored on demand into `~/.agents/pstack/upstream/` via `install.sh --pstack`.

2. **Public workflows & references**
   - `lucifertrj/xqcstack` — narrative walkthrough / roll-call QA and vertical-slice prototyping patterns.
   - `michael-denyer/pstack-claude` — cross-harness `pstack` invocation patterns.
   - `anthropics/skills` & `JimLiu/baoyu-skills` — skill packaging conventions.

3. **Logos of the agents on the front page**
   - Owners: Anthropic (Claude Code), OpenAI (OpenAI, Codex) and Google (Antigravity). These names and logos are trademarks of their owners, and the MIT license of this project does not cover them.
   - Files: `agents.js` and `assets/stage/agent-*.webp`.
   - Role here: They show which agent does the work in each example. This project is independent, and none of these companies sponsors or endorses it.
