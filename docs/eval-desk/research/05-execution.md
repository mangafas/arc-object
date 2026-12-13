# 05 · What will happen if I press this button again?

**Recommendation.** Let the operator see what will be reused, what could execute and which limits apply before choosing an action. Start with the existing local worker. A small recovery rehearsal would tell us more about readiness than adding another provider.

## Useful precedents

[Promptfoo’s command line](https://www.promptfoo.dev/docs/usage/command-line/) separates resuming an incomplete evaluation from explicitly retrying errors. In its red-team workflow a completed target request interrupted later is retained with its usage and skipped on resume. A successful retry can replace an error. For Arc, retaining the first error alongside a linked retry would preserve the evidence needed to measure first-attempt reliability. That costs storage and requires naming the attempt used in summaries.

[Inspect’s controls](https://inspect.aisi.org.uk/options.html) separate per-sample token, time and dollar limits from retry policy. A cost limit needs pricing data. [Inspect also supports rescoring saved logs](https://inspect.aisi.org.uk/scorers.html). These are independent decisions. A model-based judge could cost money even when the answer stays frozen.

## What Arc already guarantees locally

The [worker](../../../src/runs/worker.py) freezes a four-slot schedule, verifies planned inputs before dispatch and records a reservation before calling the script. The [reader](../../../src/runs/read.py) distinguishes a stopped worker between cases from one with an outstanding reservation. The [script’s SQLite journal](../../../src/runs/provider.py) records dispatch separately from worker state. Both stores live on the same trusted host. This establishes a local recovery mechanism. It cannot establish how a remote service billed an interrupted request.

| Operator intent | Evidence reused | What runs |
|---|---|---|
| Inspect a result | Saved operation and records | Read only, plus the inspection receipt |
| Rescore historical line 91 | Stored answer 35,555, reference 1,635, verified scorer | Local scoring only, zero provider calls. Both judgements are misses in the [recorded check](../round-2/worker.md). |
| Reconcile a stopped dispatch | Matching completed journal record | Collect and score the existing outcome. Missing proof blocks progress. |
| Resume between cases | Frozen plan and completed slots | Outstanding scripted cases within the original limit |
| Start again under a new ID | Current local plan | New arithmetic run. The historical model experiment cannot be rerun through this command. |

**Worked boundary.** Suppose one slot has finished and the second was reserved when the worker died. Without a journal entry the count of calls is unknown. If the journal has a start alone, two calls are recorded but the second outcome remains unknown. With a matching completed record, reconciliation restores slot two. Only then can resume execute the last two slots. Showing “1 of 4 complete” alone makes all three states look identical.

## What to decide before extending execution

Show scheduled, finished, reserved and verified calls separately. Present the next permitted action and why any action is blocked. The current cap applies per local operation. A fresh ID starts a new allowance. The [proposed campaign](../campaign.md) would require a shared budget across operations with explicit reservations and metering. Its estimate is not authorization. External spend remains $0.

## Independent follow-up assignment

> Read src/runs/{worker,read,provider}.py, test/runs.test.ts, docs/eval-desk/round-2/worker.md and docs/eval-desk/campaign.md. Produce recovery-matrix.md offline using synthetic records only. Give each crash point an expected state, displayed counts, permitted action, resulting journal length and blocking reason. Include all three second-slot cases, concurrent resumes, a changed input under an existing ID and a two-call cap. Reject any plan that repeats an ambiguous request, drops a scheduled slot, mutates the original judgement or permits a third call under that cap. Mark which expectations have tests and cite the missing ones. Do not change code, run providers or touch historical stores.
