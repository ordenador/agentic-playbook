# Empirical Evidence & Limits

What I measured about working with agents, and how far each result goes. Sections 1 to 3 come from pilots I ran on **December 16, 2026**.

---

## 1. One vs. two agents

I replayed three tasks in isolated worktrees, two that I could split and one short coupled fix. Both configurations used the same model tier and passed the same tests. For the two separable tasks, the record also shows separate write scopes, hidden acceptance tests, equal effort and no human intervention. I have no record of those four details for the coupled fix.

| Task type | Pairs | Elapsed time with two agents | Estimated API cost with two agents |
|---|---:|---:|---:|
| Separable | 2 | 30–50% lower | 30–50% higher |
| Short coupled fix | 1 | Up to 5% higher | 90–95% higher |

Each comparison used one run per configuration. The ranges are rounded outward to multiples of five percentage points. They describe these runs only and are not confidence intervals. The [dashboard](https://ordenador.cl/agentic-playbook/dag-lab.html#metricas) shows the same ranges, and the [kit](../benchmarks/README.md) lets you compare your own tasks.

---

## 2. Short Coupled Fixes & Exact Hints (Public Go & CPython Repos)

In a separate comparison on short Go and CPython fixes, giving one agent the exact file and line reduced gross tokens by **19.7%** and estimated API cost by **3.8%**.

The coupled comparison above includes coordination and verification. I start with one agent and consider a second when the write paths are independent and the potential time savings justify the extra cost.

---

## 3. Symbol Location (20 Queries Across 4 Projects)

Across 20 symbol/file location queries over four codebases (measuring whether the target path appeared in the top-3 results):

| Method | Top-3 hits (out of 20) |
|---|---:|
| Ordered local file tree listing | **19 / 20** |
| BM25 lexical search | **18 / 20** |
| Semantic vector index | **11 / 20** |

**Takeaway:** Simple deterministic filesystem and lexical tools locate known symbols reliably without extra semantic indexing overhead.

---

## 4. Limits

1. **Small separable sample (`n = 2` task pairs):** two time wins yield a two-sided exact sign test `p = 0.50` (`95%` binomial CI `15.8%–100%`). These runs justify heuristics (*default to 1 agent; cap writers; isolate write paths*), not universal numerical thresholds.
2. **One coupled fix (`n = 1`):** each side ran once and the time gap was under 5%, so it could be run-to-run noise. The cost gap was much larger, but it is still a single case. It needs at least three runs per side.
3. **No proof that a skill beats a plain request:** I have not compared any of the skills or commands in this repository with the same request made without it.
4. **Scope:** The pilot did not measure the share of tokens spent re-reading context. Ritmo 8 illustrates the workflow and was not part of the timing comparisons.
5. **No raw logs:** sections 1 to 3 give results without the logs behind them, so you can't recompute those numbers.

---

## 5. Ritmo 8 reset experiment · December 18, 2026

How could a broken reset pass the video check? I ran both checks on the [original instrument](https://ordenador.cl/agentic-playbook/demo/index.html), then on 16 temporary copies. Each copy deliberately skipped a different pad during reset. Both checks passed on the original.

| Check | Injected faults detected |
|---|---|
| Run the video script, which changes snare step 8, starts playback, resets and checks all pads | 1/16, snare step 8 only |
| Toggle one pad at a time and compare the entire pattern after one and two resets | 16/16 |

The other 15 pads already matched the initial pattern in the video. Skipping any of them gave the expected final state. These counts describe only the 16 single-pad omissions. They say nothing about audio quality, combined edits or agent speed.

[Reproduce the experiment](../GUIDE.md#probar-restablecer) with `python3 -B scripts/prueba_ritmo.py`. The [script](../scripts/prueba_ritmo.py) checks the identity of each detected omission and stops on an unexpected result.

---

## 6. Shopping list walkthrough · December 27, 2026

The recap video of the [shopping list](https://ordenador.cl/agentic-playbook/demo/compras.html) checks and unchecks bread. I repeated its steps on six temporary copies. In each one, the counter ignored one action on one item. Both checks passed on the original list.

| Check | Injected faults detected |
|---|---|
| Repeat the steps of the video, which only touches bread | 2/6, both actions on bread |
| Check and uncheck each item separately | 6/6 |

[Reproduce the experiment](../GUIDE.md#basta-con-probar-lo-que-sale-en-el-video) with `python3 -B scripts/prueba_compras.py`. The [script](../scripts/prueba_compras.py) stops on an unexpected result.

---

## 7. Commands from plain words · December 28, 2026

Does the agent open the right command when nobody types it? I gave real agents a fresh copy of the skills and of the [shopping list](https://ordenador.cl/agentic-playbook/demo/compras.html). They could only read files, and each run stopped as soon as a command opened. It counts only when the first one was the right one.

| One run per message | Messages | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
|---|---:|---:|---:|---:|
| Typed the way people do, short and without capitals | 40 | 17 | 40 | 39 |
| The six phrases to start with on the home page, in Spanish and English | 12 | 11 | 12 | 12 |
| Requests from the home page in Spanish | 40 | 34 | 40 | 39 |
| The same requests in English | 40 | 33 | 40 | 40 |
| The same needs in other Spanish words, without any phrase of the dictionary | 40 | 13 | 31 | 36 |
| Everyday messages that need no command, and got none | 60 | 60 | 58 | 59 |

**Everyday phrases.** The first dictionary used words such as “launch a swarm” or “explain this module”. Now it has the ones people say, such as “swarm it”, “what is left” or “eli5”. With the first dictionary, the messages in the top row opened the right command 11 times with Haiku, 33 with Sonnet and 36 with Opus.

**One agent or several.** The home page compares two requests that only differ in the last sentence. I sent both three times, in Spanish and in English. Sonnet and Opus opened the right command all 12 times. Haiku did it 5 times, and never in English.

**Long descriptions get cut.** The phrases come at the end of each description. With many skills installed, Claude Code 2.1.358 cut them at 200 characters in my sessions, and 10 of the 40 commands were longer than that. Now they all fit, and [`lint-skills.py`](../scripts/lint-skills.py) rejects a longer one. The manual explains [why the list gets shorter](https://code.claude.com/docs/en/skills).

**The three messages of the home page.** I pasted the first one into Claude Code (Sonnet 5.6) and Codex 0.180.0, each with an empty home folder. Both installed the 36 commands and took care of the line that Codex needs. On December 30 I changed the second one, which now starts with “Split the work”. Sonnet and Opus opened `/pstack-swarm` all 16 times I sent it, eight in Spanish and eight in English. Then I let Sonnet finish it once in each language, in a small project where I had planted a bug, a broken link and a confusing sentence. Three agents worked at the same time and I got one report with all three, in 53 seconds in Spanish and 70 in English.

**Codex.** Since version 0.176, Codex CLI [only shows the agent the names of the skills](https://learn.chatgpt.com/docs/build-skills.md). I sent 12 of the Spanish requests from the home page to version 0.180.0 both ways, once each: it opened the right command for 4 with that default and for all 12 with `omit_skill_descriptions = false`. With that line it also got 39 of the full 40 and 39 of the 40 typed the way people do, and it left 18 of 20 everyday messages alone.

**Cost.** The 40 descriptions take about 2,660 tokens of every session, against 610 when only 12 commands were visible, according to `/context` in Claude Code.

**Limits.** I wrote both the phrases and the messages, so they sound alike. I chose the wording of the descriptions by comparing seven versions on 20 of the requests in other words, so those 20 favor it. Sonnet opened the right command for 18 of them and for 13 of the 20 I wrote afterwards. The project is small and the messages are one or two sentences long. This counts which command opens. It does not say whether the command improves the answer.

[Reproduce the experiment](../scripts/prueba_frases.py) with `python3 -B scripts/prueba_frases.py sonnet`. It needs Claude Code, takes a minute or two and spends tokens. Agents vary, so expect a few differences.

---

## 8. An 11-line guide for agents · December 30, 2026

Does a short [`AGENTS.md`](../AGENTS.md) change how an agent works in this repository? I asked for two small edits in Spanish: add “dímelo fácil” to `/bro`, where it fits, and “en qué va esto” to `/ketchup`, where another phrase has to go. Each run got its own copy of the repository, with the guide or without it, and none of my personal settings. An edit is right when the new phrase is there, nothing else is lost and the repository's checks pass.

| Three runs of each request | Right | Ran all nine checks | Median steps | Median time |
|---|---:|---:|---:|---:|
| Haiku 5.5 without the guide | 4 of 6 | 0 of 6 | 10.5 | 20 s |
| Haiku 5.5 with the guide | 6 of 6 | 6 of 6 | 8 | 35 s |
| Opus 5.6 without the guide | 6 of 6 | 0 of 6 | 5 | 36 s |
| Opus 5.6 with the guide | 6 of 6 | 6 of 6 | 3 | 34 s |

In the two wrong edits, the description of `/ketchup` went over the limit and the agent said it was done. Without the guide, each agent chose which of the [nine checks](../.github/workflows/ci.yml) to run, from none to eight.

**What you name gets run.** Earlier versions of the guide also named the browser test of the home page. I asked Opus to change one sentence of that page. Without a guide it took 14 seconds. With those versions, three of four runs were still on the browser test after 200 seconds. I took the line out and it took 27.

**Limits.** Two requests in one small repository, and I wrote both the guide and the requests. Six right edits instead of four could be chance. Running every check each time, instead of never, is hard to explain that way.

To repeat it, make two copies of the repository, delete `AGENTS.md` from one and send the same request to both.
