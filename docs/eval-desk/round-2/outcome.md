# Did the Eval Desk work for someone new?

The first screen now asks what the experiment compared. It explains how
24 questions produced 360 attempts and leads to the six questions with
misses. Pick a question, compare the actual answer with the reference and
a match, then check what was recorded. A separate local run can be paused,
closed and resumed. Its answers come from a script.

## What the evaluation found

The owner could not understand the original page, even though all 47
automated tests passed. One fresh browser agent could report the totals
but could not explain what P/H2 and C/H2 meant. A different agent could
explain the redesigned page. Each agent saw only one version. They had
one goal at a time and no walkthrough. These are small proxy observations.
**We still do not know whether a person can use this unaided.**

| Question | Original | First redesign | After repairs |
|---|---|---|---|
| What changed across conditions? | Could not explain | Identified the difference | Identified the difference |
| Could the reader find an actual miss and match and challenge a proposed explanation? | Both tasks passed | Both passed | Both passed |
| What did the filtered comparison show? | Counted by hand | Counted by hand | Read 0 of 15 and 15 of 15 directly |
| What survived a missing archive? | Identified the gap | Identified the gap despite misleading wording | Separated intended setup from verified delivery |
| Could a fresh tab reopen the interrupted run? | Unavailable | **Failed**. Returned to historical overview | Opened the right run, then reflected completion |

The two new readers each completed the separate recovery task. The last
reader also checked a historical answer again. That reader needed a short
scroll for the filtered counts and went back to find the original delivery.
**Compare with a match** selects a success for the same question. It can
select a different repeat. Check both repeat labels before treating a
comparison as paired.

The first redesign placed the miss's evidence below a different answer.
It also described intended delivery as certain when the trace was absent.
Both are evidence risks even though the reader gave creditable answers.
The [repair log](repairs.md) preserves the failures and the changes. The
remaining interpretation risk is separating what a condition was designed
to supply from what the recorded messages prove. Even the verified archive
cannot show the exact provider request or establish why an answer missed.

The independent ledger still gives **344 of 360** historical matches.
The line 91 rescore kept 35555 against 1635 and used no calls. The local
worker was killed between cases. The completed run preserved the first
incorrect result and recorded four distinct scripted calls for four
planned attempts with no charge. Scheduled slots remain visible when
work is missing. An ambiguous dispatch requires independent evidence
before recovery. All three clients could discover an unfamiliar key and
inspect the same evidence. The Arc sessions used scripted providers.

The original evaluator accepted a planted false label and failed to
produce a verdict when a browser request was missing. The reviewer
kept those results, added checks and replayed the same evidence. See
[the challenge table and independent verdict](verdict.md). This improved
fault detection. No product grade was raised on that basis.

## Open the evidence

[Launch and verification commands](../operate.md). Open **Experiments**.
The following records come through the same experiment and observation
keys as the historical and local results. A finding includes its status,
criterion, observation, supporting records and any evidence gaps.
Detailed records preserve the original reader response and ratings.

| Desk record | Frozen subject | Example observation |
|---|---|---|
| [Original](../../../universes/study/studyOriginal.json) | 905ba1d | A-goal1 |
| [First redesign](../../../universes/study/studyDesk.json) | 8a8d413 · product manifest 7ef309a82a06 | B-navigation |
| [Retest](../../../universes/study/studyRetest.json) | 1335abe · product manifest f85c7db99322 | C-navigation |

The [study design and results](study.md) distinguish first-use outcomes
from machine checks. The [integration log](../HANDOFF.md) lists versions.
The [operator guide](../operate.md) includes tests and the publication
replay.

Record IDs remain stable. The archived inputs under `data/round2/` are
local to this machine. They include the frozen copies, SHA-256 manifests,
screenshots, study packets, independent logs and the record of planted
defects. The UI does not serve arbitrary files. Local evidence paths refer
to the repository root. The review population was added only after the
participant builds were frozen. To replay, use the original copies without
the imported findings. The same OS account had access to the workspace.
Masking concealed names, but visual differences were apparent.

## Limits and next assignment

No external evaluation was authorized or started. The script tests recovery
and accounting. It tells us nothing about model performance. The separately
proposed [calibration](../campaign.md) still needs isolation, an independent
author, a metered gateway and explicit approval.

> Give a person unfamiliar with the desk a clean historical home without
> the published findings. Ask what changed and what the counts mean before
> any clicks. Then ask for one miss, the evidence for an explanation and
> the result of a filtered comparison. Record the first unassisted answers,
> confusion and gaps as a new version. Keep all execution offline.
