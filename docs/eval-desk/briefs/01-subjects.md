# 1 · Subjects and one execution path

**Outcome.** One file defines an evaluation of any subject. One command runs it, under a grant with cost caps. The same command serves the CLI, the desk and a controller agent.

Shared rules, the attempt contract and the hand-off format are in [README.md](README.md).

## Where things stand

There are two execution paths, and both are tied to one kind of subject.

- `src/evaluation/command.ts` → `session.ts` → `save.ts` runs configured evaluations. `runSession` can only drive a Pi session over an Arc draft, with a handle form H1–H3, and it grades inside the run.
- `src/runs/` (`command.ts`, `worker.py`, `read.py`, `provider.py`) is the scripted local worker behind `arc run` and the desk's run button. It handles operation identity, events, cancel, pause, `maxCalls` and timeouts, with locked, fsynced state.
- `trials/energy/` duplicates the configured path: `command.ts` (`energyCommand`, with a hard-coded checkout path), `session.ts`, `trace.ts`, `evaluator.ts`, `run.ts`, `orchestrate.ts`, and `transfer/run.ts`.
- `keys/evaluationRun/source.py` carries the `LEGACY` special case for `energy-jointshock-h3`.
- In definitions, `subject` (for example `"energy-portfolio"`) names a data domain, not the thing under test.

## What to build

1. **Drivers.** A driver is the platform code that runs one kind of subject for one scheduled slot and returns an attempt (see the attempt contract in [README.md](README.md)). Drivers are fixed points, like runners: rare, reviewed, and living in `src/evaluation/drivers/`. Ship two:
   - `arc-pi`: today's Pi session over an Arc draft. Its configuration is the universe, handle form and hold list.
   - `model`: a bare model receiving the prompt and optional inline context, with no Arc home at all. This proves the subject doesn't need to be Arc.

   A definition names the driver and gives each condition as that driver's configuration. Resolve the clash with the existing `subject` field in a way that keeps the frozen definitions' revisions valid: their bytes must not change.

2. **Reading never runs a subject.** Asking a key returns declarations, schedules and saved records. Only the command dispatches. `evaluation` (or `evaluationRun` with `{}`) reports the driver and the configuration fields it accepts, so an agent can see what's configurable without reading source.

3. **One command.** Merge `src/runs` into `src/evaluation`. Keep from the worker: operation identity, the event log, cancel, interruption handling and atomic state writes. Keep from the configured path: grants of exact schedule IDs, definition and scorer revision checks, snapshot hashes, and replay that returns saved state. Pick one language for the dispatcher and delete the other.
   - **Grants** carry caps: `maxSessions`, `maxInputTokens`, `maxCostUsd`. They're checked before each dispatch, against usage derived from saved `responses`. A session already running may overrun by itself, and the run record says so.
   - **An interrupted dispatch** stays unresolved until someone explicitly marks it `abandoned` or `resumed`. It's never retried automatically.

4. **Grading after the save.** The command saves the attempt, then calls the definition's scorer on the saved answer and writes the result beside the attempt as its own record. Brief 3 turns these records into judgement arcs. Keep `score` working for existing callers by reading that record.

5. **Surfaces.**
   - **CLI:** `arc run <evaluation> <id…> [--max-cost-usd N] [--max-input-tokens N] [--max-sessions N]` replaces the current local-only `arc run`. It uses the scripted or faux provider unless the host enables a real one.
   - **Desk:** the run action calls the same command. The run list shows state, caps and usage.
   - **Key:** `evaluationRun` gives schedule, list, run state and per-attempt views.

6. **Energy studies as definitions.** `energyRisk`, `energyTransfer` and `energyTransfer2` read through the shared path. Delete the duplicated orchestration files in `trials/energy/` and `trials/energy/transfer/run.ts`. Keep `check.ts`, `transfer/check.ts`, the reference scripts, and anything still needed to re-verify a published number. Move the external checkout path into the host grant's `snapshotRoot`. Replace the `LEGACY` branch with a read-only mapping that lives with the frozen record.

7. **Contract first.** Your first checkpoint is `docs/eval-desk/attempt.md` plus the matching type in `src/evaluation/`.

## Primitive budget

Drivers are the one new fixed point allowed, and the `model` driver is the case that justifies them: no existing type can host a subject that calls a provider without turning a read into an action. Add no new key types or link kinds. Any new key needs a meaning that explains why an existing key's view couldn't carry it.

## Acceptance checks

Run from a clean clone at the hand-off commit unless noted.

1. `npm test` passes, including new tests for every check below that can run offline.
2. **Two drivers through one path.** An offline test defines one evaluation with an `arc-pi` condition and a `model` condition, both against the faux provider. It runs both through the command, then asks `experiment` with `{view:"selection",by:["condition"],measures:["scheduled","attempted","points","possible","input"]}` and gets both groups with correct counts.
3. **Model subject is really bare.** In that test, the `model` attempt's `given` holds no Arc arcs, keys or legend, and its trace shows no `arc_*` tool.
4. **Replay is idempotent.** Dispatching the same ID twice, sequentially and concurrently, makes exactly one faux provider session. The second call returns the saved state.
5. **Caps stop dispatch.** With faux usage of 1,000 input tokens per session and `maxInputTokens: 2500`, a grant over five IDs dispatches three sessions at most and records why it stopped.
6. **Interruption stays explicit.** Killing the dispatcher mid-session leaves the slot `interrupted`. Re-running the same ID returns `interrupted` without dispatching. Marking it `abandoned` is recorded as an event.
7. **Nothing Energy-specific is left.** `grep -rniE "energy|jointshock|arc-projects" src/evaluation src/runs keys/evaluationRun` returns nothing, apart from read-only mappings for frozen records that are named and commented as such.
8. **Published totals hold.** With the local `data/energy-evaluator` home present (a working-copy check; brief 2 makes it work from a clone), reading through the shared path gives:
   - energyTransfer: broad 24/24 and 138,594 input tokens; selective 24/24 and 75,168
   - energyTransfer2: selective 63,995; revised 77,249, each 24/24
   - energyRisk: four saved attempts that rescore offline to their saved scores.

   Paste the command and the output.
9. **The desk shows a new evaluation.** `bin/arc ui` against a fresh home lists the test definition from check 2 in the catalog with zero runs. In `trials/browser`, a browser check starts one scripted run from the desk and sees its state change.
10. **The old paths are gone.** List the deleted files. `rg -l "energyCommand|runEnergy|src/runs/worker" src trials test` returns nothing.
