# Eval platform · briefs

Arc is the platform that evaluations run on. The **subject** under test can be anything that answers a task: an Arc universe in a Pi session, a bare model, an external agent, a repository at a commit. These five briefs make that true across the backend, the desk and the keys an agent asks.

Each brief is one task for a fresh agent. Read `AGENTS.md` first, then your brief, then the files it names. The research under `docs/eval-desk/research/` and the older briefs are history. Open one only when your brief points at a specific fact in it.

## Order

```
1 Subjects and one execution path ─┐
                                   ├─> 3 Judgements ─> 2 Evidence integrity ─> 5 Agent interface, desk journey, platform eval
4 Analysis ────────────────────────┘
```

| Brief | Starts | Owns (`scripts/flow task start --owns`) |
|---|---|---|
| [1 · Subjects and one execution path](01-subjects.md) | done | `src/evaluation`, `src/runs`, `trials/energy`, `keys/evaluationRun`, `universes/evaluations`, `home.json`, `bin/arc`, `src/cli.ts`, `test/configured-eval.test.ts`, `test/evaluation.test.ts`, `test/runs.test.ts`, `docs/eval-desk/configure.md`, `docs/eval-desk/attempt.md`, `src/ui/server.ts`, `src/harness/local.ts`, `src/desk/evaluations.py`, `trials/browser/subjects.mjs` |
| [4 · Analysis](04-analysis.md) | done | `keys/experiment`, `keys/observation`, `src/desk/read.py`, `src/desk/trace.py`, `src/ui/workspace.js`, `src/ui/views.js`, `trials/desk`, `trials/browser`, `test/composition.test.ts`, `test/desk.test.ts` |
| [2 · Evidence integrity](02-integrity.md) | done | `src/evaluation`, `keys/evaluationRun`, `keys/judgement`, `keys/experiment`, `src/desk`, `src/ui`, `home.json`, `evidence/`, `trials/energy/transfer`, `test/integrity.test.ts` |
| [3 · Judgements](03-judgements.md) | done | `keys/score`, `keys/judgement`, `keys/evaluationRun`, `src/evaluation`, `src/runs`, `src/cli.ts`, `src/harness/local.ts`, `src/desk`, `home.json`, `src/ui`, `universes/evaluations/frozen`, `keys/localRun`, `keys/experiment`, `keys/observation`, new scorer key folders, `src/harness/extension.ts`, `test/judgement.test.ts`, `test/runs.test.ts`, `test/round2.test.ts`, `trials/browser` |
| [5 · Agent interface, desk journey, platform eval](05-platform.md) | after 1–4 are integrated | `keys/*/meaning.md`, `src/ui`, `docs/eval-desk`, `universes/evaluations/platform.json`, `src/evaluation/drivers/check.ts`, `GLOSSARY.md`, `AGENTS.md`, `test/platform.test.ts` |

`src/ui/desk.js` is shared by 1 and 4: brief 1 changes only the run action and catalog, brief 4 only URL and selection state. Re-read it before each edit and checkpoint it with explicit paths. A brief that needs a file it does not own asks the orchestrator to reassign it. Brief 1 publishes the attempt contract in its **first** checkpoint so that 2, 3 and 4 can plan against it.

## The attempt contract

Brief 1 owns this and may refine the field names. The meaning stays fixed.

| Field | Meaning |
|---|---|
| `id`, `evaluation`, `revision` | The scheduled slot's ID, the evaluation arc and the definition hash it ran under |
| `slot` | `{question, condition, repeat}` |
| `subject` | Which driver ran, with its configuration and the hash of every source it was given |
| `given` | Everything the subject received before it acted: prompt, opening context, held arcs, inline material |
| `answer` | The raw final output, plus its parsed form when it parses |
| `responses` | Usage exactly as each provider response reported it, one entry per request. Totals are always derived from these |
| `trace` | Requests, actions and payloads, or `null` with the reason it is missing |
| `state`, `error` | `completed`, `failed`, `interrupted` or `unknown`, with the error text |
| `started`, `elapsedMs` | Wall clock |

An attempt carries **no score**. Grading reads a saved attempt and writes its own record, which brief 3 turns into judgement arcs.

## Working rules

- **Version control** goes through `scripts/flow` as `AGENTS.md` describes. Use your own harness name for `FLOW_AGENT` and `--harness`.
- **No paid runs and no provider changes.** Use the faux provider in `test/faux.ts` and the scripted provider in `src/runs`. Leave `src/model.ts` untouched.
- **Primitive budget.** Each brief names what it may add. Anything beyond that needs a written case: the concrete question, why composing keys, types and links could not answer it, and what the new piece lets you remove.
- **Frozen records stay readable.** The historical spike, the desk studies and the three Energy evaluations must still open with the same totals after every brief.

## When a check goes red

Acceptance checks are fixed before work starts. A red check stays red in your hand-off, with its output.

1. If you believe a check is wrong, leave it as written. Put your evidence in the hand-off under **Disputed checks**, and the orchestrator decides.
2. After two failed attempts at the same fix, stop. Hand back what you observed, what you tried and what you would try next.
3. If the work needs something outside your primitive budget or file ownership, stop and write the case.
4. To abandon a direction, use `scripts/flow undo` back to your last good checkpoint. Keep the reason in the hand-off.

## Hand-off

Write `docs/eval-desk/briefs/NN-handoff.md`, in this order:

1. **Checks.** Every acceptance check from the brief, with its result (pass, fail or not run), the exact command and the relevant output.
2. **Observed.** What you saw happen, with commands to reproduce it.
3. **Inferred.** What the evidence supports but does not prove.
4. **Unknown.** What you could not establish.
5. **Changed.** Paths, what was added, what was deleted, and any primitive you added, with its case.
6. **Disputed checks**, if any.

Report results, not progress. Leave out milestone language, confidence scores and summaries of how well it went.

## Verification

A separate agent verifies each brief. It receives the brief and the repository at the hand-off commit, and does **not** see the hand-off. It runs every acceptance check from a clean clone. It writes `docs/eval-desk/briefs/NN-verdict.md`, listing each check as pass, fail or unknown, with output. The orchestrator integrates a task only on a verdict with no failures, or with failures the orchestrator has explicitly accepted.

Verifier prompt:

> Clone this repository at commit `<sha>` into a new temporary folder. Read `AGENTS.md` and `docs/eval-desk/briefs/README.md`, then `docs/eval-desk/briefs/NN-*.md`. Run every acceptance check in that brief exactly as written. For each, record pass, fail or unknown, with the command and its output. Record anything the brief claims that you could not check. Write the result to `docs/eval-desk/briefs/NN-verdict.md`. Leave other files unchanged. No paid runs.
