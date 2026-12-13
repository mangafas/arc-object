# Brief 4 · Analysis

## Checks

Results below are from a fresh filesystem copy with the historical source available. The checkout was already on a shared agent branch. I used explicit paths with `scripts/flow checkpoint`. The independent hand-off commit clone and verdict remain outstanding. The tested copy included concurrent brief 1 work. The shared desk.js checkpoint includes its run action and catalog edits alongside the URL changes. Other brief 1 files are outside these checkpoints.

```sh
CHECK=$(mktemp -d)
rsync -a --exclude=.git --exclude=/data --exclude=node_modules --exclude=.flow-worktrees ./ "$CHECK/"
ln -s "$PWD/node_modules" "$CHECK/node_modules"
cd "$CHECK"
export ARC_PLAYWRIGHT="$HOME/code/arc-projects/desk-kit/node_modules/playwright/index.mjs"
npm test
node --max-old-space-size=48 --disable-warning=ExperimentalWarning trials/desk/composition.mjs
node --disable-warning=ExperimentalWarning trials/browser/analysis.mjs
export ARC_DATA_DIR=$(mktemp -d)
node --disable-warning=ExperimentalWarning trials/desk/home.ts > "$ARC_DATA_DIR/config"
bin/arc sync "$ARC_DATA_DIR/config" >/dev/null
node trials/desk/input.mjs
bin/arc ask step4Spike experiment '{"view":"selection","measures":["correct","scheduled","ask_errors"]}'
```

1. **Pass** · `npm test` reported 82 tests, 82 passed, 0 failed. Both composition and desk tests passed. An earlier working-tree run during concurrent Energy edits reported 67 passed, 13 failed in `test/evaluation.test.ts`, including `Cannot find module .../trials/energy/session.ts` and a discovery mismatch for `warehouse`. The subsequent full runs passed without modifying that test here.
2. **Pass** · The 48 MiB composition command above reported `delta: -69100`, `increased: 12`, `tasks: 24`, largest increase `adapt-6` at 123337. It reads comparison rows from experiment and checks the six inputs against observations.
3. **Pass** · `diff -u /tmp/brief4-before.js src/ui/workspace.js` against the pre-edit file. The three relevant excerpts follow below. To check the current grid alone run `rg -n 'scheduleRows|\.reduce\(|const candidates|const sides' src/ui/workspace.js` (no matches).
4. **Pass** · `node --disable-warning=ExperimentalWarning trials/browser/analysis.mjs` printed `P/H2 0/15, C/H2 15/15, opened 15. Input and challenger change kept 5 tasks.` The browser also opened the 16 individual misses and checked that selecting failed attempts retained exactly those 16.
5. **Pass** · `node trials/desk/input.mjs` uses only `bin/arc ask` for reads. Output was `C/H3 higher on 12 of 24 tasks. adapt-6 24851 → 148188`. C/H2 lines 118, 238 and 358 contributed 6976, 8903 and 8972. C/H3 lines 120, 240 and 360 contributed 8187, 69799 and 70202. The script prints all six IDs.
6. **Pass** · `node --disable-warning=ExperimentalWarning trials/browser/analysis.mjs` printed `adapt-1|P|H2|1 same 15 IDs in browser, reload and experiment`. This was a task search.
7. **Pass** · Same browser command printed `Agent → URL [ 'C2-human' ] → stale → explicit refresh.` The scripted conversation returned selection arguments and member IDs. The same link exposed no rows after a new finding was written to a disposable study. Refresh included the new finding.
8. **Pass** · Same browser command asserted `Substitution · P/H2 repeat 1 → C/H2 repeat 1` and a correct second pane. The composition test checks two misses stay paired and a different repeat can be chosen separately.
9. **Pass for logged Arc errors** · The last ask above returned T/H2 with 72/72 matches and 28 ask errors and C/H1 with 72/72 and 2. C/H2 and C/H3 had 72/72 and zero. P/H2 had 56/72 and zero. See Unknown for the scope of “tool errors”.
10. **Pass** · The same 48 MiB command printed `Stream 240000 120000 0 adapt-6` (groups, increases, incomplete, largest). It repeats the original task groups and independently streams the comparison rows.

### Grid diff excerpts

```diff
-function scheduleRows(data, columns, query) {
-    const groups = q.groups.filter(g => columns.includes(g.name));
-    const attempts = groups.flatMap(g => g.attempts.filter(Boolean));
+const response = await read({arc:d.arc,key:"experiment",args:{...args(),grid:true}});
+const conditions = v.headings;

-const sides = {all:rows, failed:rows.filter(q => q.failed), recurring:rows.filter(q => q.recurring)};
-sides.review = findings.filter(x => x.a.status !== "pass");
-const attempted = groups.reduce((n,g) => n + g.attempted,0);
-const matches = groups.flatMap(g => g.attempts).filter(a => a?.correct).length;
+$("span", b).textContent = v.scopeCounts[scope] ?? "";
+const visible = study ? v.findings : v.questions;
+const total = metric ? format(value(c)) : c.correct + "/" + c.attempted;

-const candidates = (visible.length ? visible : peers).flatMap(g => g.attempts).filter(b => b?.correct);
-const match = candidates.find(b => b.run === a.run) ?? candidates[0];
+const {counterparts=[], success} = arc === d.arc ? o : {};
+const match = current.successes[id];
+select(match.id,item,`Substitution · ${a.condition} repeat ${a.run} → ${match.condition} repeat ${match.repeat}`);
```

## Observed

The existing browser journey also passed with Chromium 153.0.8010.12 using `unset ARC_DATA_DIR; node --disable-warning=ExperimentalWarning trials/browser/check.mjs`.

From the synced home above, the following selects whole tasks before narrowing to members. Change measures to input to reuse the predicate. A result's `members` is an argument object for the next ask. Add `where` from a row, then page with the returned snapshot and nextOffset.

```sh
bin/arc ask step4Spike experiment '{"view":"selection","scope":"recurring","basis":"P/H2","columns":["P/H2","C/H2"],"measures":["correct","attempted"]}'
bin/arc ask step4Spike experiment '{"view":"selection","scope":"failed","unit":"attempt","by":[]}'
```

The first returns five tasks and 30 attempts. The second returns 16 attempts. The full experiment headline stays separate from the column totals.

Frozen reads from the original checkout with a disposable copy of the saved evaluations used these commands.

```sh
root=$(mktemp -d)
export ARC_DATA_DIR="$root/energy-evaluator"
mkdir -p "$ARC_DATA_DIR"
cp -R data/energy-evaluator/evaluations "$ARC_DATA_DIR/"
cp data/energy-jointShock.json "$root/"
node --disable-warning=ExperimentalWarning trials/desk/home.ts > "$root/config"
bin/arc sync "$root/config" >/dev/null
for id in step4Spike studyOriginal studyDesk studyRetest energyRisk energyTransfer energyTransfer2; do
  bin/arc ask "$id" experiment | python3 -c 'import json,sys; d=json.load(sys.stdin);print(d["arc"],*(d["totals"][k] for k in ("scheduled","attempted","correct","points","possible","input")))'
done
```

| Arc | Scheduled | Attempted | Correct | Points | Possible | Input |
|---|---:|---:|---:|---:|---:|---:|
| step4Spike | 360 | 360 | 344 | — | — | 9079639 |
| studyOriginal | 5 | 5 | — | — | — | — |
| studyDesk | 20 | 20 | — | — | — | — |
| studyRetest | 17 | 16 | — | — | — | — |
| energyRisk | 4 | 4 | 3 | 18 | 24 | 94117 |
| energyTransfer | 12 | 12 | 12 | 48 | 48 | 213762 |
| energyTransfer2 | 12 | 12 | 12 | 48 | 48 | 141244 |

## Inferred

Lower aggregate input can coexist with increases on half the tasks. Matching task and repeat coverage permits a descriptive difference. It does not establish a common seed or a cause for the increase.

## Unknown

The stream tests the reduction. The reader still materializes the schedule, and grid mode returns the whole selected matrix. Historical `ask_errors` counts Arc ask errors. A broader claim about every tool failure would require a per-attempt `tool_errors` field from `recordedAttempts` backed by complete tool outcomes. The tests establish neither actual billing nor human comprehension. No paid runs.

## Changed

- `src/desk/read.py` supplies shared measures, exposure checks and peer choices. `keys/experiment` selects and groups slots, pages members, and returns comparison and grid projections. `keys/observation` returns the same input measure and same-repeat peers separately from success choices. Existing evaluationRun projections supply saved response usage and grades.
- `src/ui/workspace.js` removes local filtering, summation and candidate search. The grid and Usage read experiment. The inspector opens observation. `src/ui/desk.js` carries the snapshot and selection in the fragment and gates refresh. Shared links include successful search text. An empty search result travels as an empty task list to keep unmatched text private. Pins and actions remain local.
- `test/composition.test.ts`, `test/desk.test.ts`, `trials/desk/composition.mjs`, `trials/desk/input.mjs`, `trials/browser/check.mjs` and `trials/browser/analysis.mjs` cover the API, CLI, scripted arc_ask and browser paths.
- No new keys, types, links or persisted comparison objects. The comparison uses the existing measures over two sets of slots. No provider changes.
