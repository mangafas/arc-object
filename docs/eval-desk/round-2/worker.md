# Local execution and recovery

Use the [dedicated home](../operate.md) with the same absolute `ARC_DATA_DIR`
in every client. Local execution requires Python 3.9+ on a Unix host with
local filesystem locks and atomic rename. Run from the checkout. No network,
model account or historical runner is involved.

## Inspect and check a historical answer

```sh
bin/arc ask step4Spike observation '{"id":"spike-91-153a583cab563a3e"}'
bin/arc run '{"action":"rescore","id":"check91","attempt":"spike-91-153a583cab563a3e"}'
bin/arc ask trial.check91 localRun
```

A rescore checks the original task and run log pins and executes the verified
standalone scorer on the stored answer. Line 91's answer was 35555 against
1635. Both judgements were incorrect. The new judgement, its source locator
and scorer digest live under check91. The original files remain unchanged.
Rescoring invokes zero providers. A missing scorer, changed digest or unknown
attempt blocks the check.

## Start and return

```sh
bin/arc ask workbench localRun
bin/arc run '{"action":"start","id":"example","pauseAfterOne":true}'
bin/arc ask workbench localRun '{"id":"example"}'
```

Wait until the read shows `interrupted`, one completed case and three pending.
From another client using that home, resume and inspect.

```sh
bin/arc run '{"action":"resume","id":"example"}'
bin/arc ask trial.example localRun
bin/arc ask trial.example experiment
bin/arc ask trial.example observation '{"id":"example-1-1"}'
bin/arc ask home find '{"about":"trial.example"}'
```

Only the explicit command path invokes the launcher. Asking for a preview,
history, status or evidence never dispatches. Arc asks create ordinary
inspection receipts. Use only trusted local sources and variants, which can
access the caller's files. A run's id is 1–64 ASCII letters, digits, hyphens
or underscores. Repeating the same request returns its existing operation.
Changing inputs under that id is refused. Use a new id for a deliberate new
run. The scripted task set is independent of the historical experiment.

The default start runs to completion. Optional `pauseAfterOne` is boolean,
`maxCalls` ranges from 0 to 4 and `timeoutMs` from 1 to 2000. The only
provider is `scripted`. The default timeout is 2000 ms per call and the
default cap is four calls per operation. Each operation executes one case
at a time. The fixture has two addition questions, two conditions and one
planned repetition. Copying the first number matches once. Adding both
numbers matches twice. This checks the desk's accounting and recovery.
It provides no evidence about model ability. There are no tokens, grading
calls, retries or charges. No conversation, tool calls or working set are
needed for these scripted answers.

```sh
bin/arc run '{"action":"start","id":"stop","pauseAfterOne":true}'
bin/arc run '{"action":"cancel","id":"stop"}'
bin/arc run '{"action":"start","id":"timeout","timeoutMs":10,"maxCalls":1}'
bin/arc run '{"action":"start","id":"empty","maxCalls":0}'
```

## What survived

- `$ARC_DATA_DIR/runs/<hash>/state.json` contains the current operation.
  The directory is SHA-256 of the JSON string of the id, including quotes.
  The launcher locks mutations, saves the plan and schedule, then allows
  the detached worker to enter. A temporary file, fsync and atomic rename
  keep the previous snapshot readable until the next is complete.
- The plan pins `addition/1`, `scripted/1`, `exact-text/1`, `local/1` and
  the provider and scorer source digest. It includes the questions, numbers,
  references, conditions and limits. `planId` hashes the frozen plan.
  `snapshot` hashes the current read, including the results.
- `attempts` contains every scheduled slot from acceptance onward.
  `case` is the operation and one-based slot, `run` the planned repetition
  and `id` the case followed by the execution number. All retries are zero.
  Each result carries input, answer or error, UTC start/end, provider wall
  time in ms, scorer version and evidence references. States are `pending`,
  `correct`, `incorrect`, `error`, `missing` and `inconclusive`.
- The operation advances from `accepted` to `running`. `completed` counts
  recorded outcomes including errors. A timeout consumes a reservation.
  An exhausted cap stops the run as `failed`. Provider errors also cause
  a failed terminal result. `cancel` preserves a dispatched case and stops
  further scheduling. Cancelled or failed runs retain missing slots.
- A worker crash releases the worker lock. Between cases the next read
  reports `interrupted`. Resume verifies the schedule and executes remaining
  cases. A crash after reservation leaves `unknown`. Calls are null when
  dispatch cannot be established. Run
  `bin/arc run '{"action":"reconcile","id":"example"}'` on an unknown run.
  Only a matching completed provider record restores the outcome.
  Resume separately if interrupted. Missing proof leaves the run blocked.
  There is no automatic retry.

The independent dispatch journal is `$ARC_DATA_DIR/runs/provider.sqlite`.
It records each id, operation, request, UTC timestamps, wall time, output,
error and charge in USD. Inspect it directly, without an Arc ask.

```sh
sqlite3 -readonly "$ARC_DATA_DIR/runs/provider.sqlite" \
 'select operation,id,request,answer,error,wallMs,chargeUsd from calls order by rowid'
node --disable-warning=ExperimentalWarning --test test/runs.test.ts
node src/evidence/reconcile.ts
```

The tests kill workers between cases and during dispatch, with and without
a saved result. They also exercise competing clients, partial replacement,
changed inputs, cancellation, timeout, missing prerequisites and exhausted
budget. Local files assume a trusted host. A digest helps detect drift but
does not protect against someone rewriting all evidence. External evaluation
remains disabled with $0 authorized. Any later pilot needs the isolation,
metered gateway, pricing check and new approval in the
[proposed $6.21 calibration](../campaign.md).
