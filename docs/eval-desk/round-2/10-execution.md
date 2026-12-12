# 10 · Run one experiment from start to recovery

Implement the offline portion of [05](../05-runs.md). A user can check a saved answer again or schedule a fresh local attempt, leave the desk, and later understand exactly what happened. Deliver a working local execution path this round. Keep real model dispatch disabled.

## First complete journey

1. Inspect one saved historical failure. Rescore the original output using a pinned scorer and record a new judgement. Show the original, the new judgement and any difference. Assert zero provider calls. Never invoke the historical runner against its original storage.
2. Choose a reviewed local task set with a deterministic provider. Preview tasks, repetitions, conditions, versions, maximum calls and spend, missing prerequisites and differences from the historical setup. Show what will be saved. Do not present a scripted result as evidence of model capability.
3. Submit deliberately. Persist the operation identity and plan before work. Make the active run discoverable from a second client. Return accepted, running and terminal states with counts against the schedule. Include failures, cancellations and unknown outcomes. Do not rely on a tab, in-memory job or long-lived conversation as the record.
4. Interrupt between two cases. Kill the worker and restart it. Resume remaining work once, preserve completed attempts, and surface any ambiguous in-flight outcome for reconciliation. Distinguish retry from a planned repeat. Keep every attempt and the judgement version used.
5. Navigate from the resulting summary to the original input, model-visible output, score, error, evidence and inspection history. Compare two local conditions using the views from 09. Preserve differences in scope. Do not pool historical and local correctness.

## Implementation choices

Use existing stores and the Arc model where they fit. Draw an explicit boundary between read-only representations and the component authorized to dispatch. Do not add arbitrary command, file path or executable arguments to the browser. Keep provider wiring unchanged. Use an allowlisted local fixture and deterministic spy for tests. Capture versioned, machine-readable records suitable for 11 to inspect and reuse. Keep untrusted logs inert. Restoring a deep link, polling, inspecting a receipt or asking a variant must never accidentally submit a job.

## Evidence required

Test invalid plans, competing submissions with one operation id, reuse of an id with different inputs, cancellation, a timeout, partial writes, crash before and after dispatch, zero remaining budget, missing scorer and a request for a disabled provider. Verify counts against a separate provider log. Test UI → CLI → Arc and the reverse using the same operation. Show recovery in a fresh process. Include a read-only inspection command, a repeatable offline run command and the paths to local artifacts. Document what remains before any external run.
