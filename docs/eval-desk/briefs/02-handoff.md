# Brief 2 · Evidence integrity

## Checks

All commands ran from a fresh `git clone` of checkpoint `fa699d6` into a new temporary folder, with no `data/` folder, unless noted. `npm ci` installed 99 packages.

1. **Pass.** `npm test`: 93 tests, 92 passed, 0 failed, 1 skipped. The skipped test is brief 3's `published Energy totals, input and original score receipts survive migration`. It skips itself when the ignored `data/energy-evaluator` folder is absent. Test 50 checks the same totals from `evidence/`. In the working copy with `data/` present, 93 of 93 passed. `test/integrity.test.ts` is tests 44–51. `node_modules/.bin/tsc --noEmit` exited 0.

2. **Pass.** Test 45 adds 50,000 to `responses[0].usage.input` in a copy of a sealed faux attempt. Verify returns `red` with `seal mismatch`, and the `input` measure for that condition is `null` with `unknown: {input: 1}`. Separately, it changes only `state.json` → `summary.inputTokens`. Verify returns `red` with exactly `["derived usage mismatch"]`. On a frozen record, the same edit in the clone:

   ```text
   tokens red contaminated=false ["seal mismatch: The record differs from its seal.","snapshot unchecked: No snapshot root, so 2 snapshot inputs were not checked."]
     broad {"attempted":6,"condition":"broad","input":null,"points":24,"unknown":{"input":1},"where":{"condition":"broad"}}
   ```

3. **Pass.** Test 46 appends ` The code is Q9.` to `given.prompt` and the opening user block. Verify sets `contaminated: true` with `"Q9" in prompt`. The default `experiment` selection gives the guide row `{attempted: 0, points: null, input: null, excluded: 1}`. With `contaminated:"include"`, points are 2. On a frozen record, inserting `130812.57` (the `gas` question's `pnl`) gave:

   ```text
   plant red contaminated=true [..., "contaminated: Reference value before the subject acted: 130812.57 in prompt; 130812.57 in opening context", ...]
     broad {"attempted":5,"condition":"broad","excluded":1,"input":130361,"points":20,"where":{"condition":"broad"}}
   ```

4. **Pass.** Test 44 runs an arc-pi attempt whose codemode call reads `stockroom`'s guide. `trace.actions` contains `Q9`, while `given.prompt` and `given.opening` do not. Verify returns `ok`, `contaminated: false`, with no reasons.

5. **Pass.** Test 47 changes `Q9` to `Q8` in `answer.raw` and gets `red`. Separately, it changes one `"verdict":"correct"` to `"incorrect"` in the saved judgement file and gets `red` with `seal mismatch: judgement.warehouse.… differs from its seal`. Frozen record, one digit of the saved answer changed: `answer red … seal mismatch: The record differs from its seal.`

6. **Pass.** Test 48 deletes `trace` from a saved attempt. Verify returns `unknown` with exactly `["missing trace"]`. The guide row reports `attempted: 1, input: null, unknown: {input: 1}`, and the totals report `unknown: {input: 1}`. Frozen record with `evidence.trace` deleted:

   ```text
   trace unknown contaminated=false ["missing trace: The sealed trace was removed.","unobserved requests: …","opening unavailable: …","snapshot unchecked: …"]
     broad {"attempted":6,"condition":"broad","input":null,"points":24,"unknown":{"input":1},"where":{"condition":"broad"}}
   ```

   Reproduce the frozen variants of checks 2, 3, 5 and 6 in a clone. Edit `evidence/energyTransfer/transfer-1-gas-broad-1/result.json`, then read verify and the experiment selection through `openEvaluator(<new temp dir>)`. Run `git checkout -- evidence` between edits.

7. **Pass.** In the clone, with no `data/` and `HOME` set to an empty folder, I ran brief 1's check 8 script unchanged. It prints:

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

   `evaluationRun {view:"verify"}` reported `{"contaminated":0,"ok":0,"red":0,"unknown":12}` for each transfer study and `unknown: 4` for energyRisk. Every snapshot reason reads `No snapshot root, so 2 snapshot inputs were not checked.`

8. **Pass.** Test 49 uses a model-driver definition. The faux provider returns `503 service unavailable` twice, then answers, with `maxRetries: 3` and a grant of `maxSessions: 100, maxInputTokens: 1000000`. The attempt records `requests: 3` and three responses, and `state.json` has three `request` events. `usage.inputTokens` equals the sum of all three responses' input and exceeds the last one alone.

9. **Pass.** Test 51 copies `src`, `keys`, `universes`, `evidence`, `home.json` and `package.json` into a temporary folder and removes `keys/score/source.py`. In that copy it opens an evaluator. The `energyTransfer` attempt read returns `ok` and the judgement read returns 1. Verify returns `unknown` with `["snapshot unchecked","scorer missing"]`.

10. **Pass.** `rg -n "sk-|Bearer |encrypted_content|refresh_token" evidence/` printed nothing and exited 1.

## Observed

- Seals use the receipt mechanism unchanged. After `save`, `command.ts` asks `evaluationRun` on `attempt.<evaluation>.<id>` twice: `{}` with askId equal to the arc id, and `{view:"trace"}` with askId `<arc>/trace`. The key returns the record without its trace, then the trace. Each receipt's `output` is the SHA-256 of the canonical JSON, and the receipt is linked `about` the attempt arc. Because the trace has its own seal, deleting it gives `unknown`, while changing anything else gives `red`.
- `trials/energy/transfer/audit.ts` now runs on verify plus the existing `replay`. `node trials/energy/transfer/audit.ts` and `… followup` print the per-design totals above with `verify { ok: 0, red: 0, unknown: 12 }`. With `--snapshot-root ~/code/arc-projects/energy-portfolio` (working copy only), energyTransfer gives `{ ok: 12, red: 0, unknown: 0 }`.
- The 27 traced published attempts each have as many `trace.requests` as `responses`, so none reports unanswered requests. `energy-programmable-01` and `energy-jointshock-h3` predate tracing, so verify reports `missing trace`, `unobserved requests` and `opening unavailable` for them. Their `input` is now unknown in desk measures, where it was a number before.
- The browser checks `trials/browser/{subjects,judgements,analysis,gap,check}.mjs` pass in the working copy. `check.mjs` failed once on a timeout and passed when rerun unchanged. `subjects.mjs` failed until I changed `src/ui/desk.js`. The Energy experiments now have records in every fresh home, so a new run moves Warehouse to the top of the catalog. The desk remembered open sections by position, so it reopened the wrong one. It now remembers them by experiment and section.
- `bin/arc sync` then `bin/arc ask energyTransfer evaluationRun '{"view":"verify"}'`, against a fresh `ARC_DATA_DIR`, returns the per-attempt results.

## Inferred

- Tracked seals catch an edit to a record that doesn't update `evidence/receipts.json`. Someone who rewrites both can only be caught through git history. The same is true of local seals in `data/receipts.sqlite3`, which an author with disk access can change.
- The leak check follows your decision during this task: it scans what the subject was shown. That is the prompt, the opening context (held arcs' legends included) and inline material. A draft value reached through an ask counts as a tool result. The warehouse `inline` condition gives its answer inline, so it is flagged `contaminated` and excluded by default. That changed one assertion in brief 1's `test/configured-eval.test.ts` (see Changed).
- Numbers match by absolute value in cents, rounded half up like the scorer, with thousands separators, `$`, `-`, `−` and `(` accepted. Digits attached to letters, dots, slashes or hyphens are skipped, so dates, IDs and versions do not match. Strings match exactly, at word boundaries.

## Unknown

- Requests that never reach `beforeRequest`, such as a crash between reservation and the first request, remain invisible to the hooks. Such a slot has a `dispatch` event and no attempt, and caps report its usage unknown, as before. A request whose body pi-ai rebuilds inside one Pi attempt counts again through `beforeProviderRequest`. The faux provider builds no body, so that path is untested.
- The frozen Energy records keep only a hash of their composed draft. Under the narrowed rule the draft is not scanned, so this does not limit the leak check.
- Snapshot inputs are verifiable only with a `snapshotRoot`. Without one they report `unknown`, so every Energy attempt is `unknown` in the desk and in a fresh clone.
- In a home whose definitions root has no `src/evaluation/verify.ts` (tests with a custom root), the `verify` view cannot find the verifier. It errors, and the desk marks those attempts `unknown` with the reason.
- Old unsealed records under `data/evaluations` report `unsealed` (unknown). Nothing seals them retroactively.

## Changed

- **Added** `src/evaluation/verify.ts`: `sealAttempt`, `adoptEvidence`, `verifySlots` (the checks), and `verify(world, arc)`, which asks the key. The `evaluationRun` key's `{view:"verify"}` lists slots and files, then runs this file, so the desk, CLI and agent share one path.
- **Added** `src/evaluation/freeze.ts`, which copies, strips and seals published attempts into `evidence/`. Ran as `node src/evaluation/freeze.ts data/energy-evaluator data`.
- **Added** `evidence/` (2.8 MB, tracked): 27 `result.json` files for energyRisk, energyTransfer and energyTransfer2, `energyRisk/energy-jointShock.json`, and `receipts.json` (56 seal receipts). Written as canonical JSON. **Removed before tracking:** 28 `conversation` values (provider session IDs), each replaced by its SHA-256, and 124 `asks[].askId` values, which embed the session ID. Each ask keeps its receipt ID, which is a hash of that askId. No credentials or encrypted reasoning were present. The freeze aborts if a credential pattern remains.
- `universes/evaluations/frozen/records.json` names each frozen record folder (`records`). The standalone path now resolves inside that folder, and the `home` name check is gone.
- `src/evaluation/trace.ts` counts every observed provider request. `session.ts` records `attempt.requests`. `command.ts` writes a `request` event per request, seals after save, and caches `summary` (totals derived from responses) in `state.json`. `save.ts` adds `derive`, and `usage` leaves totals unknown when requests outnumber responses. `judgement.ts` adopts tracked seals before migrating judgements. `attempt.ts` adds the optional `requests` field.
- `keys/evaluationRun/source.py`: attempt-arc reads, `records`, `located`, `verification`, the `verify` view, and requests derived from the attempt when present. `src/desk/evaluations.py` reads frozen records from `evidence/`, attaches `integrity` and `contaminated`, and nulls usage that is not known. `src/desk/read.py` excludes contaminated attempts from every count except scheduled, and adds `excluded` and per-measure `unknown`. `keys/experiment/source.py` adds `contaminated: "exclude" | "include"` and reports `excluded` and `unknown` on rows and totals.
- `src/ui/{views.js,workspace.js,desk.css}`: a dot on each red, unknown or contaminated mark (contaminated is also struck through), reasons in its label and in the answer pane, and caveats in the legend (`N contaminated excluded`, `Input tokens unknown for N`). `src/ui/desk.js` keeps open sections by identity.
- `keys/evaluationRun/meaning.md` and `keys/experiment/meaning.md` describe verify, attempt arcs, integrity, exclusion and unknown counts.
- `trials/energy/transfer/audit.ts` is rewritten on verify. Dropped: its checks of the untracked `data/*-author.json` design sessions.
- **Outside the listed ownership:** `universes/evaluations/frozen/records.json` and `test/configured-eval.test.ts`. The test now reads the warehouse experiment with `contaminated:"include"` for its original counts, and asserts that the default excludes the inline row (`excluded: 1`). `docs/eval-desk/attempt.md` (brief 1's) does not yet mention `requests` or the seals.
- **Primitives:** no new link kind, type or runner. Seals are receipts linked `about`, on the existing `attempt.*` arcs, which now also list `evaluationRun`. `evidence/receipts.json` is those receipts in their existing shape. A fresh clone has no receipts database, and a seal made at clone time would seal whatever bytes were present, so the seals have to travel with the records. The file is read-only and adopted into the home on open.

## Disputed checks

None.
