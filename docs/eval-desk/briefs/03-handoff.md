# Brief 3 · Judgements

## Checks

I tested implementation checkpoint `a4f53973cf2aab8e0fb4ca5c81cabee6659062f2` in a fresh filesystem copy. I excluded an unrelated working file and supplied the ignored evidence separately. Independent clean-clone verification remains pending.

```sh
CHECK=$(mktemp -d)
export ARC_EVIDENCE_DATA="$PWD/data"
export ARC_PLAYWRIGHT="$HOME/code/arc-projects/desk-kit/node_modules/playwright/index.mjs"
rsync -a --exclude=.git --exclude=/data --exclude=node_modules --exclude=.flow-worktrees --exclude=/docs/research/poteto-agentic-engineering.md ./ "$CHECK/"
cd "$CHECK"
npm ci --offline --no-audit --no-fund
node_modules/.bin/tsc --noEmit
node --max-old-space-size=48 --disable-warning=ExperimentalWarning trials/desk/composition.mjs
npm test
node --disable-warning=ExperimentalWarning trials/browser/judgements.mjs
node --disable-warning=ExperimentalWarning trials/browser/check.mjs
node --disable-warning=ExperimentalWarning trials/browser/subjects.mjs
```

1. **Pass.** TypeScript exited 0. `npm test` reported 85 tests, 85 passed, 0 failed and 0 skipped. Tests 44–49 are in `test/judgement.test.ts`.
2. **Pass.** `npm test` tests 44, 46 and 49 checked the migrated totals, original receipts and composition. The composition command above returned C/H3 minus C/H2 input of −69,100, increases on 12 of 24 tasks, and a largest increase of 123,337 on adapt-6 (24,851 to 148,188). It printed `Stream 240000 120000 0 adapt-6`. I also ran brief 1's published-totals script against copies of the saved records. Each `true` compares the entire saved score with an offline rescore.

   ```sh
   mkdir -p data/energy-evaluator
   cp -R "$ARC_EVIDENCE_DATA/energy-evaluator/evaluations" data/energy-evaluator/
   cp "$ARC_EVIDENCE_DATA/energy-jointShock.json" data/
   sed -n '/^node --disable-warning=ExperimentalWarning --input-type=module <<.JS./,/^JS$/p' docs/eval-desk/briefs/01-handoff.md | sed '/^JS$/q' | sh
   ```

   ```text
   energyTransfer broad 24/24 138594
   energyTransfer selective 24/24 75168
   energyTransfer2 selective 24/24 63995
   energyTransfer2 revised 24/24 77249
   energyRisk energy-evidence-01 0/6 true
   energyRisk energy-evidence-02 6/6 true
   energyRisk energy-jointshock-h3 6/6 true
   energyRisk energy-programmable-01 6/6 true
   ```

3. **Pass.** `npm test` test 46 and `node --disable-warning=ExperimentalWarning trials/browser/judgements.mjs` checked the justified abstention on `spike-96-3daaeae35c01b8df`. P/H2 showed 56/72 by default, 57/72 with the reviewer and 1 disagreement under either selection.
4. **Pass.** `npm test` test 45 changed the string comparison in a copy of the scorer and rescored a saved energyTransfer fixture. The new judgement scored 3/4, the original was unchanged and the faux provider count was 0.
5. **Pass.** `npm test` test 45 passed the saved answer to the rubric fixture. Its third judgement marked loss incorrect and recorded the fingerprint of the rubric source. The original judgement still compared equal.
6. **Pass.** `node --disable-warning=ExperimentalWarning trials/browser/judgements.mjs` compared the scripted codemode read with the desk panel. Both cited `judgement.warehouse.25cc581b9184a0abafae9010dcf72a9f` on `eval-370674fc09a1de14ef4851b9cd41503d`. The granted repeat produced `eval-9263b5d1bb350c2b33396ebfeac61d0d`.
7. **Not run.** Brief 2's verifier is unavailable. The substitute passed in `npm test` test 45. The judgement's output receipt matched the fingerprint of its saved bytes, then differed after the test replaced one `"incorrect"` with `"correct"`.
8. **Pass.** `node --disable-warning=ExperimentalWarning trials/browser/judgements.mjs` saved `judgement.step4Spike.4ce412dbe507c188dc4f6fb42f259ba4` through the form and printed `56/72 → 57/72 · 1 disagreement · Run again disabled`. The other two browser commands above passed in Chromium 153.0.8010.12.
9. **Pass.** `npm test` tests 46–48 checked the `judges` link to the scoped attempt for `spike-91-153a583cab563a3e`, the pinned scorer digest `sha256:0e9846959040622845b19f12a07e4074b46387d6919c79450c5aa4dcb5a09446`, zero additional provider calls and the archived `trial.check1` rescore. The saved workbench state and events compared equal and resume returned a read-only error. Test 58 recovered a journaled call without a second dispatch.
10. **Pass.** The first command reported `No such file or directory` for all three paths. The second printed nothing. Both exited 1.

    ```sh
    ls src/runs src/evaluation/local.ts src/evaluation/rescore.py
    rg -n '"action": *"(start|reconcile)"|action:"(start|reconcile)"' src keys
    ```

## Observed

With the evidence environment above, run `node --disable-warning=ExperimentalWarning --test test/judgement.test.ts`. The Energy test migrates twice and finds one original judgement per attempt with the original grade receipt. The historical test finds 360 spike originals, one saved rescore from the B-check archive, and 5, 20 and 17 originals for studyOriginal, studyDesk and studyRetest. The browser command in check 6 exercises both the review and repeat paths in a temporary home.

## Inferred

The totals and receipt comparisons support using the original judgement at the attempt's revision as the default. Selecting a reviewer, scorer key or key with source hash uses the latest matching judgement at that revision and falls back to the original where absent. Disagreement counts each attempt once if any field verdict differs, even if the points agree.

## Unknown

A separate agent still needs to verify the checkpoint in a clean clone. The ignored Energy records, B-check archive, historical spike and pinned arc-core source must be available to reproduce the archival checks. No paid or live provider ran. The rubric used an explicitly authorized fixture harness. Brief 2 will determine what the full verifier reports for altered files.

## Changed

- `src/evaluation/judgement.ts`, `open.ts`, `command.ts` and `src/cli.ts` publish immutable records, retain original grade receipts and migrate saved grades on sync or evaluator open. Each judgement has its own output receipt. Raw scores remain available as evidence.
- `home.json` and `keys/{judgement,rubric,scriptScore,spikeScore}` expose reads and scoring. `keys/{evaluationRun,localRun,experiment,observation}` expose repeats, history, judge selection and disagreement. The field scorer in `keys/score` is unchanged. The rubric uses the existing agent type.
- `src/desk/{judgements,evaluations,read,workbench}.py` project saved attempts, assessments and archived runs. A single attempt uses its links. Aggregates read the experiment's judgement files. The desk reader still supports a caller-supplied ledger reader for the isolated composition fixture.
- `src/evaluation/{offline,session,drivers/model}.ts`, `src/harness/{local,extension}.ts` and `universes/evaluations/frozen/arithmetic.json` put scripted workbench runs under the evaluation command and its grant. Removed `src/evaluation/local.ts`, `src/evaluation/rescore.py`, `src/runs/`, the detached worker and old command formats.
- `src/ui/{server.ts,desk.js,desk.css,workspace.js}` show judgement history, the default judge, reviewer form, judge-specific counts, offline rescoring and granted repeats. CLI, codemode and desk use the same command for reviews and rescoring. Rubric execution requires host authorization.
- `test/{judgement,runs,round2}.test.ts` and `trials/browser/{judgements,check}.mjs` cover the command, migration, reads and browser paths.
- The only new link kind is `judges`. Several independent assessments can belong to one attempt. None of `about`, `during`, `variantOf` or `forkOf` expresses that relationship. Local attempt IDs are scoped to an experiment, so the home uses `attempt.<experiment>.<id>` as the link target and preserves the original ID in the judgement. No new runner or model tool was added.
