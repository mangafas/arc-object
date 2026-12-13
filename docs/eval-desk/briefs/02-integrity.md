# 2 · Evidence integrity and reproducibility

**Outcome.** A saved attempt that someone has changed, or a subject that saw the answer before it started, shows up as red. A fresh clone reproduces every published number without the author's machine.

Shared rules, the attempt contract and the hand-off format are in [README.md](README.md). This brief starts after brief 3 is integrated, so the attempt contract in `docs/eval-desk/attempt.md` and judgement arcs both exist. Seal judgements the same way as attempts.

## Where things stand

Codex audited the Energy transfer studies (`trials/energy/transfer/audit.ts`, which uses `trials/energy/replay.ts`) on disposable copies:

- adding **50,000 fictional input tokens** to an attempt, enough to reverse the winner, passed the audit
- inserting **the reference answer into the starting context** passed the audit
- in a copy without the ignored `data/energy-evaluator` folder, the audit could not run.

The audit rescores saved answers and compares receipts. It never checks that the stored usage, context and answer are the bytes that were written at the time. Published evidence lives only under `data/` (about 5.5 MB), which git ignores.

## What to build

1. **Seal at write time.** `save.ts` writes each attempt and records a SHA-256 hash of its canonical bytes in a receipt linked `about` the attempt arc. That's the existing receipt mechanism; add no new store. Anything that rewrites an attempt afterwards makes the hashes disagree.

2. **Derive, don't trust.** Every token, cost and request count shown anywhere is computed from `responses` at read time. A stored summary is a cache, and verification compares it against the derived value.

3. **Leak check.** For each attempt, look for the question's reference values in everything the subject received **before it acted**: the prompt, the opening context and the `given` sources (draft source, inline material, held arcs' legends). Normalise numbers the way the scorer does (cents, signs, thousands separators) and match strings exactly.
   - Tool results are out of scope. An agent that computes the answer from data is behaving correctly.
   - A hit flags the attempt `contaminated`. Contaminated attempts stay visible, and measures exclude them by default.

4. **One verify operation.** `src/evaluation/verify.ts` returns, per attempt, `ok`, `red` or `unknown`, with the reasons: seal mismatch, derived usage differing from a cached summary, contamination, a missing trace, or a snapshot input that couldn't be checked. A missing trace, or a snapshot root that isn't available, gives `unknown`, never `ok`, and never a zero.

5. **Requests that left no saved response.** Today `responses` holds only the responses that came back. A request that failed, timed out or was retried can still cost money, and real runs retry up to 20 times (`src/model.ts`, which stays untouched). Count every provider request the dispatcher can observe through Pi's hooks (`src/evaluation/trace.ts`), including failed and retried ones, and record it beside the attempt. Caps count those requests. Anything the hooks can't observe goes under Unknown in the hand-off.

6. **Tracked evidence.** Move the frozen published attempts for `energyRisk`, `energyTransfer` and `energyTransfer2` into a tracked `evidence/` folder that the evaluation backing reads, read-only. Before tracking anything, read the files and strip credentials, provider session tokens and encrypted reasoning, so only what `src/evaluation/trace.ts` already keeps remains. List what you removed. Seal the tracked records with the procedure from step 1, so a later edit is caught.

7. **Surfaces.**
   - **Key:** a `verify` view on `evaluationRun` (or `observation`) returns the per-attempt result.
   - **Desk:** a red, unknown or contaminated attempt carries a visible mark and its reasons, and measures show how many attempts they excluded.
   - **CLI:** `bin/arc ask <evaluation> evaluationRun '{"view":"verify"}'`.

8. **Replace the old audit.** Rewrite `trials/energy/transfer/audit.ts` on top of verify, or delete it if verify covers it.

## Primitive budget

Use receipts and links as they are. Add no new link kind and no new type.

## Acceptance checks

Run from a clean clone at the hand-off commit.

1. `npm test` passes. `test/integrity.test.ts` covers checks 2–6 offline.
2. **Fake tokens.** Copy a sealed attempt and add 50,000 to one response's input usage. Verify returns `red` with a seal mismatch. Separately, change only a cached summary total: verify returns `red` with a derived-usage mismatch.
3. **Planted reference.** Copy an attempt and insert one reference value into the opening prompt. Verify flags it `contaminated`, and `experiment` with the default selection excludes it and reports one excluded attempt.
4. **Tool results are allowed.** An attempt whose tool result contains the reference value, but whose opening context doesn't, is not flagged.
5. **One changed byte.** Change one character in a saved answer, and separately one verdict in a saved judgement. Verify returns `red` for each.
6. **Missing evidence stays unknown.** Delete a trace. Verify returns `unknown` for that attempt, and `input` measures over a selection containing it report the unknown count, not a smaller total.
7. **Fresh clone.** `git clone` into a new temporary folder, `npm ci`, then run the published-totals check from brief 1, check 8, with no `data/` folder and no `~/code/arc-projects` checkout. It reproduces the same totals. Snapshot-input checks report `unknown`, with the reason.
8. **Retries are counted.** A faux provider that fails twice and then answers, with retries enabled, produces an attempt that records three requests. A grant with `maxSessions` high and `maxInputTokens` set counts the input of all three, not just the last.
9. **A missing scorer source stays visible.** With the scorer key's source removed from a disposable copy, saved attempts and judgements still open, and verify reports the missing source as `unknown`, not `ok`.
10. **No secrets tracked.** `rg -n "sk-|Bearer |encrypted_content|refresh_token" evidence/` returns nothing. Paste the output.
