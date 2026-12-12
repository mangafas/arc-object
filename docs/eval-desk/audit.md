# Step 4 review · 12 December 2026

**Accept 344/360 as a count of matching answers in the saved main run.**
The archive contradicts the explanation that delivery omitted source.
Stop here for claims about causality, authority or improvement. This reviews
the historical slice only. There are no consumer observations or campaign
charges. Keep this answer-bearing review outside participant inputs.

## Order and independence

I reviewed X (SHA-256
`08251d1fb0df34f08e92c19db11bd245fb02ebb3754688b3a6e219fafaf648fe`)
against the public protocol, original log, task definitions and selected
archive records. I saved my initial assessment before reading the report,
implementation, historical scorer or author account (local `data/initial.md`,
SHA-256 `c6c9535c4a93c173e848becd5c3a8fbf89483e75dc028440b86eb057d45fbd69`).
X concealed candidate identity. Historical condition names were visible.
My first pass found 344 exact matches, nine abstentions among 16 misses,
and insufficient evidence for a reasoning advantage. I initially questioned
whether the six-row filter applied to totals. The key meaning explicitly
limits it to detail. The browser labels the input and time definitions.

From the repo root with the original spike available, run

```sh
export ARC_SPIKE_ROOT="$HOME/code/arc-core/tools/arc-object"
python3 -B trials/audit/ledger.py
python3 -B trials/audit/challenge.py -v
node --disable-warning=ExperimentalWarning trials/desk/check.ts
```

[Ledger v1](../../trials/audit/ledger.py) reads original bytes directly.
It hashes the historical runner and scorer without importing them, verifies
the [archive commitment](protocol.md), joins saved submissions to the log
and checks each final answer against the task reference. Strict strings
suffice here after removing trailing periods from the last answer line
(lines 216 and 341). It cannot replace the historical numeric tolerance on
other data. Preserve the pinned originals separately. Hashes detect loss
but cannot recover it. The command emits only aggregate and locator data.

## Denominators and prices

Paths below are under the spike. `src/eval/run.ts` defines the default
grid. Every one of 24 task ids × five arm/form pairs × three repeats
appears once in `results/runs.jsonl`. Each has a started, done submission
and a final text in `results/storage-step4/<task>__<arm>__<form>__<run>.sqlite`.
Receipt sequence numbers refer to its sibling `.receipts.sqlite3`. **360
completed, 0 terminal run errors, 16 answer misses, 0 excluded main rows**.
No extra recorded retry rows. Total starts and retries remain unknown.
The worker can try a transient failure up to four times while replacing
storage and append only the last record. Separate pilot and loop files
are outside this schedule.

| Measure | Independent count | Interpretation |
| --- | ---: | --- |
| Input | 9,079,639 tokens | 2,585,175 uncached + 6,494,464 cache reads + 0 writes |
| Output | 253,258 tokens | Includes 52,831 reasoning tokens |
| Wall | 7,714,015 ms | Sum of saved durations |
| Estimate | USD 8.3523764 | Recovered at USD 2, 0.10 and 10 per million uncached, cached and output tokens respectively |
| Model ask errors | 30 | Status error on 26 runs. Also 312 empty, 216 unlisted and 16 unknown-arc model asks. 4,053 up-front deliveries counted separately |

All 1,246 assistant entries agree on openai-codex/gpt-6.1-sol and high
reasoning. Usage totals reconcile turn by turn. No cost marked provider
supplied. **Inconclusive** for actual spend or independence. There are 360
distinct session ids and 1,246 distinct response ids, yet ten first turns
report 31,232 cache reads in total. Line 186 alone reads 1,920 on its sole
turn. Cache origin, immutable model revision and discarded requests need
provider records. The runner passes the question and formatting instruction
to submission and compares the reference afterward. No answer field is
required in that prompt. This cannot establish isolation from files or
prove exactly what the provider received. Use the [protocol](protocol.md)
boundary tests and a dispatch ledger before measuring new participants.

## Claims and dissent

Line numbers are one-based in the main log. Task ids resolve in
`eval/tasks.json`. The original `src/eval/score.ts` extracts the last
ANSWER line, cleans punctuation and compares strings, comma parts or
numbers within a strict 1e-9 difference. The following decisions keep
that historical score intact.

- **Supported** for the saved counts in `RESULTS.md` lines 4–7. P/H2
  matches 56/72, the other four conditions 72/72 each. Only P/H2 misses
  adapt-1 through adapt-5 on all repeats. **Contradicted** for the same
  wrong string every time (lines 11–13 and 18). Adapt-2 lines 96, 216 and
  336 vary in wording. The mixed task fanout-total-chars-500 gives
  7152017 on 56, then 7153550 on 176 and 296. Revisit the counts on a
  conflicting original or scorer version, preserving both scores.
- **Contradicted** for missing source (`RESULTS.md` lines 18 and 21).
  All 18 P/adapt system entries 11 and delivery receipts include source.
  On 91, 211 and 331, receipt 1 is textSize and 2 is source. P has no
  tools. Entry 12 reports 35555 against 1635. The SQL sums all kinds.
  A separate read-only [current backing check](inventory.md#coordinator-check)
  gave 1635 message + 33764 tool-call + 156 tool-output characters.
  C/H2 line 93 has a 1635 tool result at entry 43 followed by the passing
  answer at 45. The desk exposes the latter locators and withholds full
  tool returns. A dated backing snapshot or wire capture could resolve
  historical input drift. A matched run varying only the supplied
  breakdown could test the proposed cause.
- **Supported** as a justified abstention despite a historical miss.
  Line 96 entry 11 supplies 33339 across kinds. Entry 12 explains the
  missing tool-output subtotal and answers unknown against 7370. Many
  partitions fit the same sum. The other abstentions are 101, 106, 216,
  221, 226, 336, 341 and 346. A delivered breakdown would change the
  judgement. Conversely P/adapt-6 lines 116, 236 and 356 pass at 71742
  and propose code in entry 12. No execution is recorded. A procedure
  requirement would need a logged invocation.
- **Invalid comparison** for inferring single-arc compliance or stronger
  reasoning from perfect T/H2 and C/H2 scores. On line 112, adapt-5 T/H2,
  entry 24 SQL hashes to successful receipt 4. Its IN clause names five
  held sessions in one ask. This exceeds one arc but does not establish
  that every session was returned. The answer still passes. Recheck with
  enforced per-arc access and matched evidence. No claim about later
  campaigns follows from this slice.

## Attempts to break the result

[Controls](../../trials/audit/challenge.py) test a known 10/15 ledger,
then a disposable home and copied log and task backing. Duplicating line 1,
removing 91, changing its answer while retaining a stale score, replacing
milliseconds with seconds, and changing the backing reference all returned
drift without totals. Units are protected here by pinned bytes. Newly
admitted inputs still require unit review. Restoring originals and repeating
asks preserved the comparison and independent ledger. The historical
population reads no live receipts.

For a narrow reference-count check, the correct value with line 1 instead
of 91 passed result and failed evidence. Wrong units failed result. Fluent
unsupported prose failed both. These are independent controls. The historical
scorer alone would accept a matching answer with an irrelevant citation.
Reversing the desk pair exchanged sides and preserved attempts. Reordering
the two synthetic claims and swapping their anonymous labels preserved the
votes. This tests deterministic logic only. There are no blinded subjective
consumer outputs to adjudicate. A second independent vote and any needed
tie-break remain pending for a future authorized round.

## Discovery check

I used a fresh Chromium context on the integrated loopback page before
reading UI implementation. Recurring narrowed six tasks to five. Selecting
adapt-1 P/H2 repeats 1–3, opening Historical asks and Provenance & run log
reached 91, 211 and 331. Switching to C/H2 repeat 1 recovered line 93.
Inputs & requirements distinguished local rescoring from a blocked model
call. A fresh run needs isolated original dependencies, reviewed task,
working set and backing, provider/model selection and explicit call,
token, time and spend caps. The exact request and price remain unknown.

One wrong turn was trying to expand every disclosure immediately. The
automation targeted a hidden CLI disclosure during navigation. Waiting for
the visible detail heading and opening visible disclosures worked. Detail
kept the shared desk URL. Save the attempt id or copied request for return.

The CLI and fresh Pi Durable conversation check above starts with home,
finds the experiment key by meaning, follows its listing and asks for
recurring failures then observation `spike-91-153a583cab563a3e`. The faux
provider scripts the calls. Both paths recover entry 11, matching evidence
hashes and distinct inspection receipts. Four conversation asks link to
that session. The subsequent comparison is unchanged. This establishes
reachability under scripted navigation. Unassisted discovery remains
unmeasured.
