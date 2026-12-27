# Empirical Evidence & Limits

Summary of controlled pilots run on **December 16, 2026** to test when multi-agent parallelism helps vs. hurts, how exact hints affect coupled fixes, and how local tree vs. semantic search compare for symbol location. Raw traces were archived outside this public repository to keep internal project details private.

---

## 1. Suite A (one vs. two agents)

I replayed three tasks in isolated worktrees, two that I could split and one short coupled fix. Both configurations used the same model tier and passed the same tests. For the two separable tasks, the record also shows separate write scopes, hidden acceptance tests, equal effort and no human intervention. I have no record of those four details for the coupled fix.

| Task type | Pairs | Elapsed time with two agents | Estimated API cost with two agents |
|---|---:|---:|---:|
| Separable | 2 | 30–50% lower | 30–50% higher |
| Short coupled fix | 1 | Up to 5% higher | 90–95% higher |

Each comparison used one run per configuration. To protect project details, I rounded the observed bounds outward to multiples of five percentage points. The bands describe these runs only. They are not confidence intervals. The [public dashboard](https://ordenador.cl/agentic-playbook/dag-lab.html#metricas) omits individual timings, token counts and test counts.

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

## 4. Limits of Evidence (Honest Disclosures)

1. **Small separable sample (`n = 2` task pairs):** two time wins yield a two-sided exact sign test `p = 0.50` (`95%` binomial CI `15.8%–100%`). These runs justify heuristics (*default to 1 agent; cap writers; isolate write paths*), not universal numerical thresholds.
2. **One coupled fix (`n = 1`):** each side ran once and the time gap was under 5%, so it could be run-to-run noise. The cost gap was much larger, but it is still a single case. It needs at least three runs per side.
3. **Zero measured skill-by-skill uplift:** none of the individual `SKILL.md` files in this repository (`atlas`, `deslop`, `narrate-qa`, `visual-art-direction`, or wrapped `pstack` skills) has a controlled A/B uplift proof showing it outperforms a plain well-scoped frontier prompt on its own. Kept skills earn their spot because upstream `pstack` lacks an equivalent (`atlas`, `narrate-qa`, `visual-art-direction`) or expects a `/deslop` target (`deslop`).
4. **Scope:** The pilot did not measure the share of tokens spent re-reading context. Ritmo 8 illustrates the workflow and was not part of the timing comparisons.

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
