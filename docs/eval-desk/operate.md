# Eval Desk · Step 4

The historical desk reads the pinned Arc object spike on this machine. It
does not start model runs. Use Node ≥ 22.19, the installed project packages
and Python 3.9+ with SQLite. Start from the repository root. This creates a
fresh, isolated Arc home and selects the desk from the normal declarations.

```sh
export ARC_SPIKE_ROOT="$HOME/code/arc-core/tools/arc-object"
export ARC_DATA_DIR="$(mktemp -d)"
node --disable-warning=ExperimentalWarning trials/desk/home.ts > "$ARC_DATA_DIR/desk.json"
bin/arc sync "$ARC_DATA_DIR/desk.json"
bin/arc ask home find '{"query":"Eval Desk"}'
bin/arc ask home find '{"key":"experiment"}'
bin/arc get step4Spike
bin/arc ask step4Spike experiment '{"scope":"recurring"}'
bin/arc ask step4Spike observation '{"id":"spike-91-153a583cab563a3e"}'
bin/arc ui 4747
```

Use the printed loopback address, or choose port 0 for a free port. Select
**Recurring**, then the first red repeat on **adapt-1**. Compare the
question, expected and observed answers with the delivered SQL. Open
**Historical asks**, **Provenance & run log** and **Inputs & requirements**.
Select the corresponding green repeat for a comparison. Try **adapt-2**
to inspect an abstention. The footer links the new inspection receipts
and copies the equivalent requests. Refresh and Back preserve the
investigation. Save an attempt id to return from another session. The
shared URL omits arguments.

Use **All keys** for the general Arc view. **recordedAttempts** reads the
original observations in pages, including token fields with their original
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
const [arc] = await find({key})
const report = (await tools.arc_ask({arc,key,args:{scope:"recurring"}})).value
if (report.status !== "ok") return report.issues
const id = report.rows[0].left.attempts[0].id
return (await tools.arc_ask({arc,key:"observation",args:{id}})).value
```

## Evidence checks

```sh
npm test
node src/evidence/reconcile.ts
python3 -B trials/audit/ledger.py
python3 -B trials/audit/challenge.py -v
node trials/desk/check-first.ts
node trials/browser/check.mjs
node trials/browser/gap.mjs
```

The first-draft check requires the private author capture in [HANDOFF](HANDOFF.md).
The browser checks require Playwright with its matching Chromium. Set
`ARC_PLAYWRIGHT` to an installed Playwright index.mjs if it is outside
this checkout. They use temporary homes and write local screenshots under
`data/desk-evidence`. The gap check omits the Pi archive on purpose.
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
provider. Durable new judgements and fresh calls belong to [05](05-runs.md).

Only use trusted local code. A Python backing selects the working directory.
Python keys and variants can access other files with the user's permissions.
A separate home isolates Arc state only. Follow the [isolation protocol](protocol.md)
before any blind experiment.
