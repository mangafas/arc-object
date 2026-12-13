# From screen limits to full-book risk

The author got read-only project access, the authoring arc's guidance and draft contract, and chose its own question. It targeted visible energy limits. I kept a joint shock question out of both author prompts. The desk uses a synthetic snapshot.

The conventional Pi session ran the desk engine correctly. The first Arc consumer saw the engine source and only energy rows. It declined to supply the full-book numbers. After seeing this failure I changed the guidance to trace the screen back to its underlying computation and preserve distinct scopes. A second author revised the first draft without seeing the question. Its consumer used the full rows and source to reconstruct the correct stress in four codemode calls.

I then edited the draft to expose the original stress function directly and moved snapshot-specific regression checks outside the key. A fresh consumer used one codemode call. See results.json for the answers and ask logs. These are single runs with different tools. The question influenced the guidance and final edit, so this is a development trace, not an independent performance comparison.

## Replay the reviewed draft

Requires the local Energy Portfolio checkout at ~/code/arc-projects/energy-portfolio with its working .venv. Inspect desk.json before running. The temporary Arc home isolates storage only. Python keys execute as the local user. From arc-object, run the offline checks with `node trials/energy/check.ts`. For a fresh model session with Pi credentials, run

```sh
ARC_DRAFT=trials/energy/desk.json \
ARC_BACKINGS='{"energyRoot":{"location":"~/code/arc-projects/energy-portfolio"}}' \
ARC_QUESTION="$(node -p 'require("./trials/energy/results.json").question')" \
node src/smoke-arc.ts energyPortfolioDesk
```

## Grade the joint shock through Arc

The [energyRisk definition](../../universes/evaluations/energyRisk.json) freezes the input hashes and six factual checks derived from the original question. This is a development regression. It measures numeric answers and position identity. It leaves the original explanation and citation quality ungraded.

```sh
bin/arc sync
bin/arc ask home find '{"key":"evaluation"}'
bin/arc ask energyRisk evaluation
bin/arc ask energyRisk questions
bin/arc ask score source
bin/arc ask energyRisk score '{"question":"jointShock","answer":{"worstId":"EN-005"}}'
```

The last ask should return partial credit (1/6). The definition revision covers prompts, rules, input hashes and references. The score receipt fingerprints the scorer separately. Grading a saved answer needs no portfolio checkout. To verify the inputs and reproduce all six fields from the reviewed universe, run `node trials/energy/check.ts` with the checkout above.

Keep the evaluator home separate. Pass only the selected prompt and format to a consumer in a reviewed draft opened with `{ variants: false }` as the third argument to `openDraft`. This blocks caller-supplied source through Arc. Reviewed keys still run with user permissions. A draft with untrusted code needs process isolation before use.

## Frozen sessions

The published definitions are read-only. For new work, [configure a new evaluation](../../docs/eval-desk/configure.md) with the reviewed draft and grant the host's checkout as `snapshotRoot`. The host supplies the corresponding `energyRoot` backing. Keep each trace in the evaluator home because it can include full retrieved data.

## Inspect and replay evidence offline

```sh
export ARC_DATA_DIR="$PWD/data/energy-evaluator"
bin/arc ask energyRisk evaluationRun '{"view":"list"}'
bin/arc ask energyRisk evaluationRun '{"view":"compare","id":"energy-jointshock-h3","other":"energy-programmable-01"}'
bin/arc ask energyRisk evaluationRun '{"id":"energy-evidence-02","view":"action","index":2}'
bin/arc ask energyRisk evaluationRun '{"id":"energy-evidence-02","view":"payload","index":2}'
node trials/energy/replay.ts energy-jointshock-h3 energy-programmable-01 energy-evidence-01 energy-evidence-02
```

Replay uses the current scorer on each saved submission. It checks the original answer, grade and scorer fingerprints, then checks available ask receipts against retrieved values and provider tool outputs against Pi messages. Original files stay unchanged. These checks establish internal consistency. They cannot authenticate a rewritten archive. The earlier standalone H3 configuration comes from the original launcher's default. Both initial runs predate request tracing.

The first traced attempt (`energy-evidence-01`) returned an abstention after two sandbox errors caused by a Node launcher flag. No retrieval ran. Keep this execution failure separate from knowledge comparisons. In `energy-evidence-02` the second script stored and returned the full book. Its output appears in the next two prepared requests. Payload captures precede transport optimizations and cannot establish wire bytes or what the model attended to.
