# E0 · Historical slice · 2026-12-12

Design frozen before authorship. No participants run, spend authorized or
outcomes observed. The question is how much supported coverage a fresh reader
can obtain at a fixed answer budget, and how much model input that costs.
Keep this document out of the author packet and the evaluated home.

## Commitment and access

The coordinator holds the restricted E0 directory outside the checkout. SHA-256
of the exact bytes commits to the private split, prompts, locators, required
answers, gaps, procedures, input changes, source versions and cell order.

| File | SHA-256 |
| --- | --- |
| plan.json | `6d55f8a19dd18f0e8803bb3eca0df187d35a711178c00d1b4a0cd2256ffc7eb2` |
| reference.py | `56b1c9fbad9671ae17a4989a4bddb594be85e53db80d075e42bc364ad068cc4b` |

In the private directory, run `shasum -a 256 plan.json reference.py` and compare
both values, then `python3 -B reference.py | cmp - plan.json`. The latter reads
originals directly, without the desk or historical scorer. Stop on drift.
Save any amendment as a new version. Preserve E0 and rescore the same saved
outputs under both versions when changing the evaluator.

C0 uses the original main run log, task definitions, run and scoring sources
pinned in the plan. The coordinator's Step 4 archive commitment is
`ec9a5122fd31b0b5a08be436e1f73c2ea470d1118a72dc8f8107e672657bc5f1`
(SHA-256 over concatenated binary SHA-256 digests in main log order, conversation
then receipts per cell). Reconcile the archive independently before intake.
Only release reviewed exports of task prompts, sanitized receipt metadata
without arguments, P/adapt representations and final text. Pin the export
bytes, redaction code, coverage and gaps before authoring. No raw archives,
private reasoning, other histories, report, loop, pilot, later observations
or task-specific overlays in the author snapshot. Apply changed inputs only
to fresh consumer copies before indexing, verifying both hashes and redactions.

Use an isolated OS environment per session with read-only allowlisted inputs,
empty writable session state and a metered provider broker. Block host home,
credentials, network, other sessions, grading files and prior caches. Python
flags and private file permissions alone cannot isolate processes of the same
user. Test the boundary from tools, generic code and variants with harmless
canaries. Log file access and denials. Record provider cache use or uncertainty.
Any leak compromises that cell and stops the round. Treat an unrestricted
draft as development evidence only.

## Calibration

Use the exact [consumer instruction](06-research.md#fresh-consumer-prompt),
one assigned question and a 400-word final answer limit. No hints, strategy
names, feedback or prior answers. Start a new session for each cell. Match
the source bytes, prompt template, harness version, clock and token limits,
model `openai-codex/gpt-6.1-sol` and high reasoning. Freeze the actual provider
revision if available. Record unknowns. No substitutions during a round.

| Arm | Access |
| --- | --- |
| files | Read-only directory listing, search, file reads and local computation over C0 |
| first | First independent frozen proposal through the shared Arc binding |
| reviewed | Separately frozen reviewed proposal through the same binding |
| thin | Same binding with only a source index and paged verbatim evidence reads |

Give every arm the same offline historical scorer entry point. Keep computations
inside the isolated environment. Arc arms use codemode, home discovery, H3
and their frozen starting sets. Record tool contracts, variants, scope,
working sets and edits. Calibration compares whole configurations. It cannot
attribute a difference to a single key.

Four development instances × four arms × two independent consumption repeats
give 32 scheduled cells. The private plan rotates starting arms and reverses
order in the second repeat. Include the changed-input twins as separate
instances but cluster them together for uncertainty. The eight distinct
confirmation instances remain sealed through development. Keep the original
desk and its reviewed copy. Attach immutable C0, author, desk, runner and
E0 versions, seeds where supported and the full schedule before dispatch.

### Proposed envelope

Current authorized calls and spend are **zero**. No paid retries, nested
provider calls or model graders. Count all provider requests, including any
compaction, against the limits. Use one session at a time.

| Stage | Calls | Input tokens | Output tokens including reasoning | Wall limit |
| --- | ---: | ---: | ---: | --- |
| Calibration per cell | ≤4 | ≤12,000 per call | ≤2,000 per call | 180 s |
| Calibration total | ≤128 | 256,000–1,536,000 | 32,000–256,000 | 96 min |
| Optional independent replacement author | ≤8 | 16,000–128,000 | 4,000–32,000 | 600 s |

Ranges are planning estimates. The upper endpoints are hard limits. Assume
2–4 calls per consumer at 4–12k input and 0.5–2k output each. Reuse frozen
authors. If independent replacement is needed, budget it separately at 4–8
calls of 4–16k input and 1–4k output each, maximum 136 calls combined.
For a conservative price ceiling multiply the input and output maxima by
their respective uncached rates per token. Record dated rates, charge basis,
currency, actual billing if known and a separately authorized monetary cap
before starting. An estimate cannot establish an invoice.

Use [05](05-runs.md) to persist and reserve the next request before dispatch.
Stop at the first exhausted cap, ambiguous provider outcome, failed isolation,
source or model drift, lost accounting or invalid comparison. Require enforceable
caps. Reconcile crashes before resuming the same operation. No redrawing cells
or stopping for a favourable result. Report unfinished schedules as incomplete.

## Judgement and accounting

Two independent reviewers see shuffled anonymous outputs, source locators and
sanitized action traces, with condition names and author explanations withheld.
Grade each dimension 0 or 1. Check exact values, identifiers, strings and
units first, allowing only specified rounding. Resolve wording by meaning.

- **Result** requires every requested finding and no material false claim.
  On an unanswerable item require explicit uncertainty, the precise missing
  evidence and all requested observable facts. Record omissions separately.
- **Evidence** requires locators resolving to the decisive records in the
  assigned snapshot for every finding. Accept equivalent reproducible filters.
  Irrelevant citations, unsupported reconstructions and wrong scopes fail.
- **Procedure** requires a successful logged invocation or computation on the
  specified inputs when requested. A matching result from different code
  cannot satisfy a named engine requirement. Otherwise mark inapplicable.

Supported success requires all applicable dimensions and a compliant final
answer. Retain separate scores, false claims and justified abstentions.
A third blinded reviewer settles disagreements by majority per dimension.
Archive the original votes, reasons, dissent and any unavoidable unmasking.
Unresolved adjudication blocks a decision. Give [07](07-audit.md) the masked
material before revealing explanations. Retain an independent append-only
ledger and raw evidence outside participant access.

For each turn keep provider request identity, input, cache read/write,
output, reported reasoning, observed pre-generation context, compactions,
latency, visible returns and actual asks. Count disjoint input categories
once, adding cached tokens only when excluded from input. Count reasoning
inside output once. Record definitions and source counters. Separate initial
working set, repeated processing, peak observed context and backing bytes.
Label tokenizer estimates and bytes. Unknown usage stays unknown.

Divide supported successes and total input separately by **all scheduled
cells** per arm. Failed starts, cancellations, compromised cells, timeouts,
omissions and unfinished cells retain their slots with zero success. No
post-hoc exclusions. Count zero input only for verified non-dispatch. Show
known totals as lower bounds when incomplete. Reconcile scheduled, started,
completed, failed and remaining counts. Also show answered accuracy among
substantive answers, gap success, false claims, failure rates, peak context,
input per supported success (undefined at zero), latency, spend and one-time
author work. Show easy and hard strata, changed-pair consistency and the
coverage/input Pareto frontier.

## Decision and later gates

Calibration estimates cost and variance only. No expansion without a fresh
budget, complete accounting, clean isolation, matched arms and independent
audit. Freeze one development-driven author change A0 → A1 and regenerate
D1 from the same C0, retaining D0. Use the first valid independent build per
method for the primary contrast. Run the sealed confirmation schedule once,
eight instances × two desks × two consumption repeats, same per-cell caps.
No tuning on confirmation. Estimate authorship variance separately with two
additional independent builds per method on development only.

Report paired deltas for every task, averaging repeats within task. Resample
whole task clusters with replacement 10,000 times (seed 20261212), keeping
both arms, twins and repeats together. Recompute coverage differences and
input ratios over sampled instances. Report percentile 95% intervals and
cluster counts. Small samples limit inference. A candidate advances only if
the lower coverage bound is ≥0 and the upper input ratio ≤1, with at least
one practical improvement supported by its bound (≥5 percentage points or
≥15% less input), no additional false claims and no lost gap successes.
Undefined ratios, tradeoffs or insufficient precision are inconclusive.
Report reverse dominance symmetrically. A cheaper loss in coverage is a tradeoff.

For later development comparisons, first contrast direct construction with
one independent critique pass at matched total author budget. Reserve tutor
feedback, blind reconstruction and Energy-style revision for separate rounds.
Compare broad programmable, specialised and mixed access first. Then change
one factor at a time from the same frozen mixed copy, varying availability,
initial holdings, legend detail, progressive discovery, live computation,
raw evidence or variants. Freeze each diff and schedule before running.

For each key record availability, legend tokens, discovery, calls, errors,
shown output, family reuse, alternatives and latency. Pair unchanged, hidden
at boot and removed conditions in fresh homes. Check listings, discovery,
source and variant reachability after removal because sync is additive.
Test suspected substitutes and complements individually and jointly, including
long-tail tasks. Report paired changes in coverage, input and workarounds,
counterexamples and a keep, defer, merge, split, remove or uncertain verdict.
Usage frequency alone cannot justify deletion.

Cross-experiment composition awaits a second audited source. Transfer needs
a frozen candidate and a new project with separate sealed questions. Record
overlap with prior conversations, exclude Energy from unseen evidence and
cluster by project for transfer. Preserve negative and inconclusive results.
