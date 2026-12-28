---
name: deslop
source: agentic-playbook
description: "Code-only pre-PR cleanup: removes AI slop and dead wrappers without changing behavior. Always open first, even for quick requests like 'limpia el slop', 'simplifica este código'; 'clean up the slop', 'simplify this code'."
---

# Deslop

Remove AI-generated complexity from the current branch or task diff without changing external behavior. Act only on files touched in the current branch unless explicitly instructed otherwise.

## 1. Code Cleanup

Remove or inline:
- Speculative single-use wrappers, pass-through helpers, or unnecessary indirection.
- Silent defensive `try/catch` blocks or magic fallbacks inside already-trusted boundaries.
- Redundant type casts, avoidable `any`, or duplicated small blocks across nearby files.
- Dead flags, unused variables, and narrative line-by-line comments (for thorough prose/comment passes, invoke `unslop` or `no-comments` explicitly when `--pstack` is installed).

Rule of thumb: the smallest, clearest diff that preserves invariants wins.

## 2. Safeguard on Marked Comments

- **Delete freely:** comments that narrate obvious statements, decorative dividers, or leftover prompt summaries.
- **Never blind-delete `IMPORTANT`, `HACK`, `FIXME`, or `do not remove`:** inspect `git log -S` or `git blame` first:
  - Internal workaround or stale debt -> fix root cause or clean up with the refactor.
  - Real external invariant (browser quirk, third-party API, hardware/compiler constraint) -> **keep** it concise and specific.

## 3. Verification

1. Inspect the full `git diff`.
2. Re-run affected tests, type checks, and linters after cleanup to prove behavior is unchanged.
