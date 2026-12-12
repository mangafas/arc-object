# 05 · Make a run durable and repeatable

Build the smallest path from a historical failure to a repeatable experiment. Keep run state outside the UI and outside any individual model session. An execution that crashes before a final answer still happened.

## Distinguish the operations

- **Inspect** returns original evidence unchanged.
- **Rescore** applies an identified scorer to an existing output and records a new judgement. It makes no model call.
- **Rerun** creates a new linked attempt with frozen inputs or explicit differences. Never promise identical model output. Report missing dependencies before scheduling.

## Capture

Before starting work, persist the question, hypothesis, task set, arm, repetition, seed if supported, model and provider, harness, prompt, tools, universe and key source versions, backing snapshot, working set, scorer and execution limits. Store a reference and content digest for reconstructible inputs. Mark anything unavailable. A digest alone cannot recover missing data.

Use stable identities for a plan, scheduled case and attempt. Record lifecycle events, start/end, provider usage, wall time, actual asks and variants, visible tool returns, output, judgement and error. Associate conversation and receipt ids when available. Keep the cost of evaluation, authorship and desk inspection distinguishable. Preserve retries and cancellations. Reconcile totals against provider evidence. Avoid storing credentials or private reasoning.

## Spend and recovery

Use a local faux provider for development. Before a real campaign, show planned calls including graders, retries and authoring, estimated token range, price assumptions, concurrency, hard caps, stopping conditions and authorized scope. Never infer a budget from an old run. Without a current authorized envelope, finish local work and return a priced pilot plan. Reserve budget before dispatch, account for concurrent work and stop scheduling when remaining capacity cannot cover it. Separate measured usage, estimated API-equivalent cost and actual billing. Flag unknown spend.

Persist before dispatch. An idempotent repeat of the same request must recover the existing operation. An ambiguous provider outcome needs reconciliation before retry. A deliberate replicate needs its own identity. Resume from known state, preserving partial results. Prevent auto-refresh, duplicate clicks or a second client from starting another paid job.

## Return

Demonstrate inspection and rescoring of a historical case, then a deterministic local run with success, timeout, cancellation, crash/restart, duplicate submissions across surfaces and exhausted budget. Test an interrupted write and an unavailable model. Verify the resulting records through all three surfaces and run the independent reconciliation from 01. Provide exact offline commands and a bounded pilot plan.
