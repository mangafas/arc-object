# Configure an evaluation

One JSON file in [universes/evaluations](../../universes/evaluations) defines a scheduled evaluation. Its filename without the extension is its arc ID. Use a new ID for a new published experiment. Keep frozen files unchanged. A byte change creates a new revision and a different schedule.

## What the agent gets

Ask home for `find` with `{key:"evaluation"}`. Hold one returned arc. Its six keys cover the following questions.

| Key | Small first ask |
|---|---|
| evaluation | `{}` for the goal, revision, input hashes and rules |
| questions | `{}` for prompts and answer formats |
| evaluationRun | `{}` for configuration, `{view:"schedule",repeat:1}` for inputs or `{view:"list"}` for saved runs |
| experiment | `{view:"selection",by:["condition"],measures:["scheduled","attempted","points","possible","opening_input","input"]}` |
| observation | `{id,snapshot}` for one record with a revision check |
| score | Pass the result of `evaluationRun` with `{view:"submission",id}` to reassess an answer offline |

For a new question, keep the same selection and change the grouping. This codemode script finds the repeats behind a result using an existing evaluator home.

```js
const arc = "energyTransfer2"
const read = async (key, args) => (await tools.arc_ask({arc, key, args})).value
const base = {view:"selection", tasks:["maturity"], measures:["input","opening_input","points"]}
const {snapshot, rows} = await read("experiment", base)
const details = await read("experiment", {...base, snapshot, by:["condition","repeat","id"]})
if (details.status !== "ok") return details.status
return {snapshot, rows, repeats:details.rows}
```

Pass the snapshot again when opening a repeat. If it is stale, repeat the original selection before drawing a conclusion. Use `evaluationRun` with `{id,view:"request",index:0}` for a recorded model request. A trace can be unavailable. The full grid and traces stay out of the agent's window unless its script returns them.

## Author one definition

The [warehouse definition](../../universes/evaluations/warehouse.json) runs two conditions through the same command. The [offline test](../../test/configured-eval.test.ts) checks both with a faux provider.

```json
{
  "title": "Warehouse access",
  "goal": "Can the subject identify the stock code and units per case?",
  "subject": "inventory",
  "driver": "arc-pi",
  "snapshot": {},
  "scoring": "One point per correct field.",
  "questions": {"stock":{"prompt":"What is the stock code and units per case?", "format":"Return code and count."}},
  "references": {"stock":{"code":"Q9","count":12}},
  "universes": {"book":{"name":"inventory","subjects":{"stockroom":"One case of Q9 has twelve units."}}},
  "conditions": {
    "guide": {"universe":"book"},
    "inline": {"driver":"model","inline":"One case of Q9 has twelve units."}
  }
}
```

`subject` names the domain. `driver` defaults to `arc-pi` and a condition may override it. A `model` condition accepts optional `inline` text before the question and has no Arc home or tools. A model-only definition can omit `universes`. Ask `evaluationRun` with `{}` for the accepted fields and first schedule entry.

Each universe is an inline [Arc draft](../../keys/draftUniverse/meaning.md). Conditions can share a draft or select different ones. Optional `hold` lists starting subjects and defaults to all subjects. H1 shows IDs, H2 adds keys, H3 adds their legend. H3 and one repeat are the defaults. The schedule alternates the order of conditions across questions and reverses the sequence on alternate repeats. An agent may be granted a subset. Preserve the planned order for counterbalanced studies.

The shared [field scorer](../../keys/score/meaning.md) handles strings, numbers rounded to cents and exact nested maps. The scoring description explains the rule. It does not install a new grader. Arbitrary rubrics, live simulations and custom execution environments require additional code.

## Open and authorize

From the repo root, `ARC_DATA_DIR="$PWD/data/energy-evaluator" bin/desk` opens the existing Energy results and syncs declarations. A new home has the definitions and no saved runs. Open **Model evals → Warehouse access → Runs** to dispatch one offline session or inspect its state and usage. To inspect a separate evaluation-only home, use [openEvaluator](../../src/evaluation/open.ts) with a dedicated data directory and start `bin/arc ui` against that directory.

For a CLI run, use IDs from the same home and revision.

```sh
bin/arc ask warehouse evaluationRun '{"view":"schedule"}'
bin/arc run warehouse <id> <id> --max-sessions 2 --max-input-tokens 2500 --max-cost-usd 1
bin/arc ask warehouse evaluationRun '{"view":"list"}'
```

The CLI and desk use a faux provider that answers JSON null, an abstention. Each invocation grants only its selected IDs. Use a separate home for real work because a saved ID replays even if the provider changes. A host can explicitly supply a different consumer provider to the same command.

To enable a controller, the host supplies a reviewed set of IDs from the schedule. The host chooses the provider. Keep model execution separate from inspection.

```ts
const world = openEvaluator(dataDir)
const evaluate = evaluationCommand(world, consumerProvider, {arc, ids: authorizedIds, maxSessions: 2, maxInputTokens: 2500, maxCostUsd: 1})
const controller = await openArc({
  world, ...controllerProvider, storage: new MemoryStorage(), hold: [arc], evaluate
})
```

See [evaluationCommand](../../src/evaluation/command.ts) and the [tested lifecycle](../../test/configured-eval.test.ts) including cleanup. The controller calls `await tools.arc_run({input})` with an exact authorized schedule entry. No agent-supplied path, code or changed condition is accepted. Replaying an ID returns the saved state. Before dispatch, the command counts reservations and sums saved response usage across the granted IDs. A reached cap or unknown capped usage stops new dispatches. An active session may finish over budget. Inspect `overrun`, `usage` and `events` with `{id}`. The [attempt](attempt.md) and grade are separate records accessible with `{id,view:"attempt"}` and `{id,view:"grade"}`.

Use `bin/arc run <evaluation> <id> --cancel` to cancel a pending slot. A killed dispatcher leaves an interrupted slot. Use `--abandon` to close it or `--resume` to authorize recovery. Resume reuses a saved answer if present. Otherwise it can start another session and the earlier charge remains unknown. The host can also pass a second argument to the returned command, one of `"cancel"`, `"resume"` or `"abandon"`.

For external inputs supply relative filenames and SHA-256 digests in `snapshot` and a trusted `snapshotRoot` in the host grant. Provide any required backing declarations through the host's `backings`. Review drafts before granting execution. The answering home omits the evaluator and disables variants. Python runs as the host user, so this separation is insufficient for untrusted code.

## Boundaries

- The frozen Energy studies have read-only compatibility mappings. The early Energy Risk runs were ad hoc and have no known schedule beyond their records.
- Each selection page limits returned groups. The current file reader still scans saved records to compute the snapshot and totals. No large-store performance claim is implied.
- Run `node --disable-warning=ExperimentalWarning --test test/configured-eval.test.ts` to verify discovery, authorized execution, replay, scoring, partial results and stale reads without a provider subscription.
