# 3 · Judgements

**Outcome.** Anyone, whether a scorer, a model or a person, can say how good an attempt was without overwriting anyone else. Measures can count by any judge, and can count where judges disagree.

Shared rules, the attempt contract and the hand-off format are in [README.md](README.md). This brief starts after briefs 1 and 4 are integrated. Brief 2 comes after you, so you own all of `src/evaluation`.

## Where things stand

- `keys/score` is a field scorer: strings, numbers rounded to cents, exact nested maps. Since brief 1, `src/evaluation/command.ts` writes its output as `grade.json` beside each attempt, and `keys/evaluationRun` reads that file back as `score`.
- There are three ways to rescore today, each with its own path:
  - configured evaluations call `keys/score`
  - the desk's "Save new judgement" action on the historical spike goes through `src/evaluation/local.ts` to `src/evaluation/rescore.py`, which runs the arc-core scorer `src/eval/score.ts`, pinned by the hash in `src/desk/trace.py`
  - the historical studies carry their own score fields (`src/desk/`, `keys/experiment/source.py`, `keys/observation`).
- `src/evaluation/local.ts` (372 lines) is brief 1's "workbench compatibility" layer. It dispatches through `evaluationCommand`, but keeps its own operations (`start`, `rescore`, `cancel`, `resume`, `reconcile`), its own detached worker, and old JSON command formats. `src/runs/read.py` remains for read-only workbench clients. The command has its own decisions (`evaluate`, `abandon`, `resume`, `cancel`). That makes two vocabularies for one lifecycle.
- [market-research.md](../market-research.md) names three real records, from the historical spike (`step4` population), that a single score can't represent:
  - **line 96:** a miss where abstaining was justified
  - **line 112:** a match where scope compliance is unproven
  - **line 116:** a match where the code was never shown to run.

## What to build

1. **A judgement is an arc** linked `judges` to one attempt. It holds:
   - who judged it: a scorer key with its source hash, or a named reviewer
   - the definition revision it judged against
   - a verdict per field, with points and possible points
   - a rationale and references to evidence
   - the time.

   Judgements are immutable. Disagreement is simply two judgements linked to the same attempt. `judges` is the one new link kind.

2. **Every attempt can be judged:** configured evaluations, the Energy studies, the desk studies and the historical spike. A judgement attaches to whatever attempt or observation arc already exists.

3. **Three kinds of judge, one shape.**
   - **Field scorer:** `keys/score`, unchanged in meaning.
   - **Rubric scorer:** an `agent`-type key holding a rubric prompt. It reads the saved attempt and returns per-field verdicts. Tests use a fixture harness.
   - **Human review:** written through the command, because writing is an action. A reviewer gives a verdict per field and a note.

4. **Migration.** Turn every existing score, and every record brief 1 wrote, into a judgement by the original scorer, keeping its original receipt references. Totals must not move.

5. **Measures read judgements.** `experiment` takes a `judge` argument. The default is the scorer named in the definition, at that definition's revision, so all existing numbers stay the same. Add a `disagreement` measure: the count of attempts with at least two judgements whose verdicts differ on some field.

6. **Rescoring is not rerunning.**
   - **Rescore saved answer** writes a new judgement and makes zero provider calls.
   - **Run again** goes through brief 1's command, under a grant, and makes a new attempt.

   These are two distinct actions in the desk and two distinct paths for an agent.

7. **One path for actions.** Fold the workbench into the command, so there is one vocabulary for running and one for judging:
   - pause, timeout and call limits become grant options
   - rescoring any saved answer, the historical spike included, becomes a judgement written by the scorer key that applies. The pinned arc-core scorer becomes a scorer key whose source hash is checked the way `rescore.py` checks it today.

   Then delete `src/evaluation/local.ts`, `src/evaluation/rescore.py`, `src/runs/` and the old JSON command formats. Saved workbench runs and rescores must still open read-only, through a mapping like `universes/evaluations/frozen/`. If a piece really can't fold in, keep it and write the concrete case in the hand-off. When in doubt, fold it in.

8. **Surfaces.**
   - **Key:** a `judgement` key, or a view on `observation`, lists an attempt's judgements. `score` keeps grading a submission.
   - **Desk:** the attempt panel lists every judgement, with the default judge marked. It offers the two actions from step 6 and a reviewer form. The run history lists runs and judgements from the one command. A count changed by the `judge` choice shows which judge it used.
   - **CLI and agent:** the same reads through `bin/arc ask`, and review through the command.

## Primitive budget

The `judges` link kind is the one addition. The case for it: an attempt can have several judgements and a judgement belongs to one attempt, and none of the existing link kinds (`about`, `during`, `variantOf`, `forkOf`) means "assesses". Add no new type. The rubric scorer uses the existing `agent` type.

## Acceptance checks

Run from a clean clone at the hand-off commit.

1. `npm test` passes. `test/judgement.test.ts` covers checks 2–7 and 9 offline.
2. **Migration keeps totals.** Every number from brief 1's published-totals check, and from `trials/desk/composition.mjs`, is unchanged under the default judge.
3. **Line 96.** A reviewer judgement marks line 96 a justified abstention. Under the default judge, P/H2 still shows 56/72. With the reviewer as judge where one exists (falling back to the default elsewhere), it shows 57/72. `disagreement` for that selection is 1.
4. **Rescoring calls no provider.** Rescoring a saved Energy attempt with a changed scorer source writes a new judgement, leaves the original unchanged and makes zero faux provider calls.
5. **Rubric scorer.** A fixture rubric judges an energyTransfer answer. The judgement records the rubric key's source hash, and the field scorer's judgement on the same attempt is unchanged.
6. **Same records for agent and UI.** A scripted codemode agent writes a review on an attempt. In the desk, that attempt's panel shows the same judgement ID, and the agent's read and the UI cite the same attempt ID.
7. **Judgements are immutable.** Changing a saved judgement makes brief 2's verify return `red`. If brief 2 isn't integrated yet, mark this check `not run`, and show instead that the judgement's receipt output hash no longer matches its bytes.
8. **Browser check.** In `trials/browser`, the reviewer form adds a judgement, the count updates when the judge changes, and **Run again** stays disabled without a grant.
9. **One lifecycle.** Rescoring historical spike line 91 with the pinned arc-core scorer writes a judgement linked `judges` to that attempt and makes zero provider calls. A workbench run started before this brief still opens and shows its original state and events.
10. **The compatibility layer is gone.** `ls src/runs src/evaluation/local.ts src/evaluation/rescore.py` finds nothing, and `rg -n "\"action\": *\"(start|reconcile)\"|action:\"(start|reconcile)\"" src keys` returns nothing. If you kept any of it, this check is a fail, and the hand-off gives the case for keeping it.
