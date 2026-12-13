# 04 · Can a second reader recover the same evidence?

**Decision for review.** Give a reviewer a way to ask for a specific observation at a known snapshot. If that snapshot is unavailable, say so. Keep live inspection available separately. This is a smaller first step than retaining every historical revision.

## Follow one result through Arc

The [shared binding](../binding.md) gives the browser, CLI and an Arc conversation the same read path. Ask home for arcs listing `experiment`, ask an experiment for its schedule, then ask that arc for `observation` with an attempt ID. [The composition test](../../../test/composition.test.ts) compares the HTTP result with the CLI value and the conversation’s receipt output fingerprint using a scripted provider.

The [experiment key](../../../keys/experiment/source.py) groups attempts by task, condition and repeat. It also associates experiments with an evaluation goal from [a separate catalog](../../../universes/evaluations.json). The [observation key](../../../keys/observation/source.py) reopens the backing and looks up the attempt. It currently accepts only the ID from the caller. The meaning of a snapshot depends on the backing.

| Source | What identifies the revision | Limit |
|---|---|---|
| [Historical spike](../../../src/desk/trace.py) | Importer, result digest and task digest | Archive integrity and scorer availability have separate checks. A matching snapshot can still have missing evidence. |
| [Desk study](../../../src/desk/read.py) | SHA-256 of the study file bytes | The study’s own input snapshot is a separate field. Formatting alone changes the file hash. |
| [Local run](../../../src/runs/read.py) | Digest of the projected run | Completing another scheduled attempt can change the revision even if the selected answer stays identical. |

An [inspection receipt](../../../src/core/receipts.ts) records fingerprints of the input, source and output. It can help verify a response if someone still has it. A receipt alone cannot reconstruct arguments or retrieve the old record.

## A counterexample worth testing

Use the composition fixture’s interrupted run, `trial.fern`. A reviewer sees one of four attempts finished and copies a request for `a-1`. After another attempt finishes, a colleague sends that request. They may get the identical answer against a different denominator. Both reads can be valid while the claim about run progress no longer holds.

The [browser inspector](../../../src/ui/workspace.js#L298) already checks the returned snapshot against a pinned selection. A copied ID-only ask lacks that precondition. This scenario follows from the code and is a proposed test, not an observed incident.

## What to borrow

[LangSmith](https://docs.langchain.com/langsmith/manage-datasets#version-a-dataset) exposes read-only historical dataset versions, human-readable tags and evaluation against a selected version. [Langfuse](https://langfuse.com/docs/evaluation/experiments/datasets) supports timestamped item retrieval and explicitly excludes schema changes from dataset versioning. Both illustrate why a reviewer needs to know exactly what a version covers. Neither dataset guarantee alone would establish that our trace archive or scoring code survived.

**Recommendation.** Try an optional expected snapshot on the existing observation key. Carry the experiment arc, attempt ID and expected snapshot together. Compare against the same read used to render the answer. Return a distinguishable mismatch with no replacement answer. Keep the ID-only query for live work. Record filters and selected conditions with aggregate claims, since a snapshot alone cannot identify a subset. Preserve trace availability and scorer identity independently.

This conservative check can reject an unchanged answer after unrelated progress. If reviewers routinely need to recover superseded results, compare retaining immutable run revisions with storing only completed publication records. Both require a retention policy. A hash alone provides no historical storage.

## Independent assignment for the next agent

> Review evidence identity in Arc. Read keys/experiment/source.py, keys/observation/source.py, src/desk/read.py, src/desk/trace.py, src/runs/read.py, src/ui/workspace.js and test/composition.test.ts. Use a disposable synthetic fixture. Deliver evidence-identity.md with a short contract proposal and a client-by-client table of observed versus desired results. Include requests and expected responses for live, matching, stale, absent and partially archived records. Check that two arcs reusing an ID cannot be confused, another slot finishing cannot silently replace a pinned revision, and an absent trace cannot erase a recorded answer. Compare HTTP, CLI and scripted codemode, including distinct inspection receipts for fresh asks. Report untested behavior explicitly. Do not change production code, rewrite archives or call a paid provider.
