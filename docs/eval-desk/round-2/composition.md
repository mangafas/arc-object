# One observation in several views

The subject arc and snapshot identify a version. The observation id identifies
a scheduled slot inside it. The receipt identifies a particular inspection.
A comparison needs both answers to match the experiment snapshot. Revisiting a
slot after a run resumes can return a new snapshot with the same answer.

| Question | Operation | Where it appears | What verifies it |
|---|---|---|---|
| What happened overall? | `experiment {}` returns question, conditions, totals and all questions | Catalog, story, list of misses | `trials/desk/check.ts` compares CLI and codemode. The historical log has 344 matches in 360 attempts and 16 misses across 6 questions. |
| What happened in this pair? | `experiment {left,right,scope,query}` returns pairTotals before filtering, scopeCounts after search and rows for one scope | Condition comparison | `trials/audit/challenge.py` reverses the pair. `test/composition.test.ts` checks different pair and experiment denominators. |
| What was the answer? | `observation {id}` returns item, question, condition, status and evidence | Alone, beside a match and from a local run | `test/composition.test.ts` checks the same escaped answer after resume, its id, duration in ms, absent usage and evidence references. Rendering makes no asks. |
| What did the model receive? | The historical observation verifies archived Pi entries on demand | Evidence, historical asks and provenance | `trials/browser/gap.mjs` checks the answer survives a missing archive across HTTP, CLI and codemode. A delivered entry cannot explain why a model answered as it did. |
| How did the desk itself fare? | The same keys, one arc per study version | Findings and their individual observations | `test/composition.test.ts` checks evidence, disagreement, missing observations, no pooled correctness, duplicate ids and a changed snapshot. |
| Can I start or recover a run? | Read `workbench localRun` for the plan or operation. An explicit command performs the action. | Local work, run history, result | See [execution](worker.md) for the provider log checks. Local answers exercise the execution path only. |
| What else can I ask? | `home find` then ask a listed key | All keys, Arc browser | `test/binding.test.ts` discovers an unfamiliar key, checks all three clients and follows a variant. |

The two keys select a reader. Only the historical reader in
`src/desk/trace.py` knows the Step 4 schedule, guide labels, reviewed abstention
phrases and Pi archive. It keeps the recorded score. A tool failure need not
change the score. The renderer branches on evidence kind to expose the
available provenance. It never selects a subject or assumes a schedule.

The local reader uses the saved operation and its schedule. A study lives at
`universes/study/<arc>.json`. Its title, question, version, state, conditions
and attempts describe a single version. Include a stable id, task, question,
condition, positive run number and status for every check, including missing
ones. Use answer for the observation, reference for the criterion, evidence
for an array of artifact references, and gap and dissent for limitations.
The study file digest identifies the displayed snapshot. The original input
snapshot remains separate. An explanation and an outcome can report the
limits and finding in words.

Run `node --disable-warning=ExperimentalWarning --test test/composition.test.ts`
from the checkout. Its disposable ledger separates reading from execution.
See [operate](../operate.md) for the real historical and browser checks.
