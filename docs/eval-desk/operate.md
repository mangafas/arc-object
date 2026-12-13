# Eval Desk

Run from the repository root with Node ≥ 22.19, installed packages and
Python 3.9+ with SQLite and Unix file locks. The pinned historical files
on this machine live under `~/code/arc-core/tools/arc-object`.

```sh
ARC_DATA_DIR="$(mktemp -d)" bin/desk
```

Open the printed loopback URL. Save the printed return command to reopen
this home later. A new directory has no local run history. The normal
declarations here include the historical results and the evaluation of
this desk. The desk never requests a paid model.

Select the experiment name next to Eval Desk to switch between three tabs.

- **Model evals** compares conditions. Open a single condition, review
  questions with misses, or open the complete results grid.
- **Desk reviews** lists the [Round 2](round-2/outcome.md) evaluations
  newest first. Open all checks or just the ones that did not pass.
- **Run history** separates local runs from rescores. Open saved results
  directly or view a run to inspect its progress and recovery options.

[Configure new evals and open the saved Energy studies](configure.md). Usage follows the visible task and condition selection. Compare the same repeat from the inspector or search separately for a matching answer.

## Evaluation → experiment → task

An **evaluation** names the question we want to answer. An **experiment**
is one study with its own schedule and evidence. A **task** is one prompt
or check in that experiment. A condition is a method tested on the task.
Each repeat under a condition is one attempt.

Expand a goal to see its experiments. Expand an experiment and then
Tasks to jump straight to a prompt. The task menu in the results header
follows the visible rows. Pins stay open as you switch tasks.

[Evaluation definitions](../../universes/evaluations.json) group experiment
arc IDs under a shared title and goal. Add an arc to one group. Otherwise
its own question serves as its goal. The experiment key reads these
definitions on each ask. The experiment arc and task ID together identify
a task, even when other experiments use the same task ID.

Arc access currently contains one experiment, Step 4. It has 24 tasks,
five conditions and three repeats per condition. Eval Desk usability
contains three experiments, one for each reviewed version of the desk.

## Inspecting results

- **Results** shows tasks down the left and conditions across the top.
  Each mark opens one repeat. Press `/` to search, use the arrow keys to
  move between repeats and press Enter to inspect one. Escape hides the
  inspector. On a phone, tap Results to return to the grid.
- **Misses** selects six historical questions. **Recurring** selects the
  five that missed every repeat in at least one visible condition. Choose
  conditions in **Columns**. Column totals follow the visible rows. The
  score above the table always covers the whole experiment.
- **Outcomes** switches to summed time, estimated cost, tokens or ask
  errors per task and condition. Click a condition heading to sort by
  that metric or by misses. Click again to reverse, then again to reset.
  **Usage** shows totals for the visible questions and conditions. Open **Selection in Arc** to reuse the request.
- **Pin** keeps an answer open alongside the next selection. Use the
  experiment picker beside Eval Desk to compare across experiments. Drag
  the divider or use its arrow keys to resize. Double-click to reset.
- **Compare with a match** opens a correct repeat for the same question.
  For adapt-1, compare 35555 with 1635 and inspect the delivered context.
  The archive cannot prove the provider's exact input or why the answer
  differed. **Rescore** saves a separate judgement with zero provider calls.
- **Try interruption.** Choose New local run. Review the tasks, two
  scripted methods and cap. Choose the pause option and start. Resume
  from Run history in another tab or use the CLI with the same home.
  A new attempt is a record of a local script, with no model involved.

The [worker guide](round-2/worker.md) gives the exact commands for each
state. Use [the shared binding](binding.md) to compare CLI, UI and a fresh
scripted Arc session. An inspection receipt is separate from the operation
id. Run history and the workbench keep interrupted operations discoverable.
Refresh and Back preserve the investigation in this tab. The shared URL
omits private arguments.

## Manual setup and inspection

```sh
export ARC_SPIKE_ROOT="$HOME/code/arc-core/tools/arc-object"
export ARC_DATA_DIR="$(mktemp -d)"
node --disable-warning=ExperimentalWarning trials/desk/home.ts > "$ARC_DATA_DIR/desk.json"
bin/arc sync "$ARC_DATA_DIR/desk.json"
bin/arc ask home find '{"query":"Eval Desk"}'
bin/arc ask home find '{"key":"experiment"}'
bin/arc get step4Spike
bin/arc ask studyDesk experiment
bin/arc ask studyDesk observation '{"id":"B-navigation"}'
bin/arc ask studyRetest experiment
bin/arc ask step4Spike experiment '{"scope":"recurring"}'
bin/arc ask step4Spike observation '{"id":"spike-91-153a583cab563a3e"}'
bin/arc ui 4747
```

Use **All keys** for the general Arc view. **recordedAttempts** reads
the original observations in pages, including token fields with their original
units. For example, filter with `{"where":{"correct":false},"limit":3}`.
**Condition guide** describes what each arm could see. **Arc browser**
reaches discovery, key source, variants and the last operator sync.
An ordinary full `bin/arc sync` also includes the population. It can
include unrelated private data, so use the dedicated home for review.

## Arc from a cold start

Run `node trials/desk/check.ts` to exercise real CLI processes and a new
Pi Durable conversation with a scripted provider. Its only initial hold
is home. The check compares receipt fingerprints and traversal, including
the link to the conversation. This tests execution and discovery routes.
It does not measure spontaneous model behaviour. In codemode the path is

```js
const find = async args => (await tools.arc_ask({arc:"home", key:"find", args})).value
const key = (await find({query:"Eval Desk"})).find(x => x.match === "meaning").id
const ids = await find({key})
const arc = ids.find(id => id === "step4Spike")
const report = (await tools.arc_ask({arc,key,args:{scope:"recurring"}})).value
if (report.status !== "ok") return report.issues
const id = report.rows[0].left.attempts[0].id
return (await tools.arc_ask({arc,key:"observation",args:{id}})).value
```

## Evidence checks

```sh
export ARC_PLAYWRIGHT="$HOME/code/arc-projects/desk-kit/node_modules/playwright/index.mjs"
export ARC_SCREENSHOTS="$(mktemp -d)"
npm test
node src/evidence/reconcile.ts
python3 -B trials/audit/ledger.py
python3 -B trials/audit/challenge.py -v
node trials/desk/check.ts
node trials/desk/check-first.ts
node trials/browser/check.mjs
node trials/browser/gap.mjs
node trials/desk/review.mjs
python3 -B trials/round2/check.py data/round2/study/masked/facts.json data/round2/study/masked/reference.json
python3 -B trials/review/challenge.py data/round2/study/masked trials/round2
(cd data/round2/study/C-check && python3 -B ../../../../trials/round2/retest.py)
```

The last three Python commands replay local evidence for the independent
study. The first checker alone missed a planted label error. Run the
paired challenges too. To check source against both frozen releases, run
`shasum -a 256 -c data/round2/retest.sha256.product` from the checkout and
`(cd data/round2/candidate && shasum -a 256 -c ../candidate.sha256.product)`.
The study JSON files are a later, separate population. To regenerate the
reviewed publication without editing the checkout, run

```sh
repo="$PWD"
(cd "$(mktemp -d)" && python3 -B "$repo/trials/desk/import-study.py" "$repo/data/round2" && diff -r universes/study "$repo/universes/study")
```

The first-draft check requires the private author capture in [HANDOFF](HANDOFF.md).
The browser checks require Playwright with its matching Chromium. Set
`ARC_PLAYWRIGHT` to an installed Playwright index.mjs if it is outside
this checkout. They use temporary homes and write screenshots to
`ARC_SCREENSHOTS`. The gap check omits the Pi archive on purpose.
Keep outputs local. They include historical session identifiers.

The [inventory](inventory.md) identifies the original log and task
definitions. Import is read-through. Only ids and listings are synced.
Change either pinned input and aggregation reports drift. Changing or
losing any member of the archived database set blocks verified trace
display. Pin a separately reviewed snapshot before admitting additional
data. Keep old originals available. Sync is additive.

## A single repeat

For spike-91-153a583cab563a3e the exact case is adapt-1, P, H2, repeat 1.
The original runner selector is `--only adapt-1 --arms P --runs 1`. This
is a selector, not an execution authorization. **Do not run it in the
original checkout.** It deletes per-cell storage even when changing the
output file, can retry and can skip a recorded cell. Freeze the harness,
prompt, model and working set, review a copy of the backing, record
differences, isolate storage and authorize caps before a fresh call.
For later repeats, the original runs flag is a count starting at 1.
Use an exact case scheduler for those. Local reconciliation already
applies the historical scorer to each saved answer without calling a
provider. The desk now saves separate judgements. Historical model reruns remain disabled.

Only use trusted local code. A Python backing selects the working directory.
Python keys and variants can access other files with the user's permissions.
A separate home isolates Arc state only. Follow the [isolation protocol](protocol.md)
before any blind experiment.
