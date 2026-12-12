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

- **Investigate a miss.** Open the six questions with misses. Select the
  first question to see 35555 against 1635. Compare with a matching answer.
  Expand the delivered context for what Pi recorded. The archive cannot
  prove the provider's exact input or why the answer differed.
- **Inspect this implementation.** Open Experiments and select the desk
  evaluation. Open a finding for the criterion, observation, supporting
  evidence and limitations. See the [Round 2 report](round-2/outcome.md).
- **Check a saved answer again.** From one historical answer, review the
  scorer and save a separate judgement. This makes zero provider calls.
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
