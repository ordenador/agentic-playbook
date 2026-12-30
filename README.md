# Agentic Playbook

[Español](README.es.md) · [Mario Faúndez](https://mfaundez.com/)

Agentic Playbook is my guide for developers who use coding agents. It includes four original skills and **36 commands adapted from Lauren Tan’s [pstack](https://github.com/cursor/plugins/tree/main/pstack)**.

I start with one agent. Before adding another, I check which tasks depend on each other, which files they edit and which resources they share. Then I compare time, estimated cost and test results.

[Try the shopping list](https://ordenador.cl/agentic-playbook/index.html?lang=en#ejemplos) · [Watch a sample video](https://ordenador.cl/agentic-playbook/index.html?lang=en&example=ketchup-video#ejemplos) · [Repeat the experiment](GUIDE.md#basta-con-probar-lo-que-sale-en-el-video) · [Find a command](https://ordenador.cl/agentic-playbook/index.html?lang=en#comandos) · [Simulate a conflict](https://ordenador.cl/agentic-playbook/dag-lab.html#simulador) · [Ten slides](https://ordenador.cl/agentic-playbook/carousel.html) · [Export](GUIDE.md#exportar)

[One AI Agent or Two? What I Measured in Three Tasks](https://ordenador.cl/agentic-playbook/docs/ritmo-8.en.html) · [Leer en español](https://ordenador.cl/agentic-playbook/docs/ritmo-8.es.html)

The examples, command finder, demos and case study are available in English and Spanish. The simulator, slides, guide, architecture map, benchmark kit, design decisions, documentation index and references are in Spanish. Every command understands phrases in both languages, and you can [add your own](pstack/README.md).

## Start in three messages

Type or dictate them in Claude Code or Codex. You don't have to learn any command.

1. “Install the Agentic Playbook on this computer. It’s at github.com/ordenador/agentic-playbook”
2. In a new chat, inside your project: “Split the work: look for bugs, confusing text and broken links in this project”. Three agents work at the same time and you get a single report.
3. Keep talking. “In plain words” gets you a simpler explanation, “what is left” tells you what's pending, and “be critical” looks for bugs and shows you the proof of each one.

Each phrase opens a command, which gives your agent a complete prompt. [See what each message turns into](https://ordenador.cl/agentic-playbook/index.html?lang=en#empezar).

## Install from the terminal

You'll need Git, Bash and Python 3.

```bash
git clone https://github.com/ordenador/agentic-playbook.git
cd agentic-playbook
./install.sh --dry-run
./install.sh --pstack
```

This installs three skills (`atlas`, `deslop`, `narrate-qa`), the task planner and all 36 commands. Open a new session and ask for what you need in your own words, typed or dictated. For example, “catch me up on this project” opens `/ketchup`. The [dictionary](https://ordenador.cl/agentic-playbook/index.html?lang=en#comandos) lists the phrases for each command. Codex CLI 0.176 and later needs [one more line of configuration](pstack/README.md#per-harness-notes).

Run `./install.sh` for just the three skills. Add `--art` for visual direction. The installer copies skills to `~/.agents/skills/` and links them to supported tools it finds. To remove installed skills, run `./install.sh --uninstall`. Downloads and personal settings remain in `~/.agents/pstack/`.

## Try the planner without installing

From the cloned folder, run this example to check which tasks can run together. It uses Python and makes no model calls.

```bash
python3 -B pstack/dag-router.py <<'JSON'
{
  "goal": "Generate 7 images (4 -> 3)",
  "tasks": [
    {"id": "img1", "writes": ["out/1.webp"]},
    {"id": "img2", "writes": ["out/2.webp"]},
    {"id": "img3", "writes": ["out/3.webp"]},
    {"id": "img4", "writes": ["out/4.webp"]},
    {"id": "img5", "depends_on": ["img1", "img2", "img3", "img4"], "writes": ["out/5.webp"]},
    {"id": "img6", "depends_on": ["img1", "img2", "img3", "img4"], "writes": ["out/6.webp"]},
    {"id": "img7", "depends_on": ["img1", "img2", "img3", "img4"], "writes": ["out/7.webp"]}
  ]
}
JSON
```

Expect two waves. The default `efficient` profile schedules three images together, then the fourth. The final three wait for all four. The planner also warns that the example has no checks. Add `verify` to each task and use `--briefs` to print instructions for each agent.

## Explore

- [Skills](skills/) and [command adapter](pstack/README.md)
- [Practical guide](GUIDE.md) and [architecture map](https://ordenador.cl/agentic-playbook/docs/atlas.html)
- [Benchmark kit](benchmarks/README.md), [pilot results](docs/EVIDENCE.md) and [design decisions](adr/)
- [Documentation index](docs/INDICE.md) and [references](docs/referentes.md)
- [MIT license](LICENSE) and [third-party credits](THIRD_PARTY_NOTICES.md)
