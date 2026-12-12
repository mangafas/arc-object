# The first minute

The earlier view opened with a project label and an unexplained pair of
conditions. On the same screen, 360 counted all attempts, 72 counted attempts
in one condition, six counted questions after a filter and 30 counted tool
errors. A tool error could occur on a correct answer. Reading the ticks could
never explain those units by itself.

I considered two arrangements against the same evidence.

* **One answer first.** Start with the question about characters in message
  events, its expected 1635 and the recorded 35555. Put the experiment
  below that comparison. A reader would immediately have a concrete failure,
  but might mistake a single wrong number for the pattern of all misses,
  including refusals.
* **One experiment first.** Show its question, schedule and outcome, then
  follow the misses into individual answers. This is the implemented path.
  Every count comes from the selected representation. A condition with all
  the misses is identified descriptively. The screen doesn't infer cause.

## Where things went

| Earlier surface | Current path |
|---|---|
| Step 4 name, model and cryptic condition IDs | Experiment details, or Usage, time and cost in Compare conditions |
| Matrix as the first screen | See the missed questions, or All questions. Each opens a recorded answer. Compare with a match reuses that answer beside a successful one. |
| Pair controls, search and recurring filter | Compare conditions. Pair totals stay fixed when filtering the question rows. The count above the rows describes the visible subset. |
| Repeat ticks | Named outcomes, numbered within a condition, in the comparison or Other attempts on this question |
| Delivered context, SQL and original asks | What the model received, including Historical asks. An archive gap stays visible beside the saved answer. |
| Raw log, scorer, hashes and replay limitations | Provenance & run log and Inputs & requirements |
| Current ask, CLI equivalent and receipt | Inspection receipts & requests. All keys and Arc browser remain available. |
| Execution | Check saved answer again creates a separate judgement. New local run previews a different scripted exercise. Only the explicit action buttons submit. Run history lists operations across clients. |
| Other experiments | Experiments and links on the overview. Study results show checks and their evidence, including dissent, with non-passes first. |

The browser retains selection and disclosures in local history. Shared URLs
carry no private filters or operation arguments. Use an operation ID from run
history for an exact lookup. IDs also distinguish runs started in the same
minute. Viewing a result still creates Arc inspection receipts.

## Verification

Use the [dedicated home and environment](../operate.md). Run
`node trials/browser/check.mjs` and `node trials/browser/gap.mjs`. Both use
temporary homes. Set `ARC_SCREENSHOTS` to an absolute private output directory.
The original evidence remains under `data/desk-evidence`. The Round 2 baseline
captures are `data/round2/before-1360.png` and `before-390.png`. Candidate
captures from the combined checkout are under `data/round2/desk08`, including
`overview.png`, `mobile.png`, `paired.png`, `gap.png`, `interrupted.png` and
`failed.png`. Keep them local because they contain session IDs.

The comparison test now opens the focused pair before asserting six and five
visible question rows. It selects the readable name for C/H3, opens the
evidence disclosures explicitly and still checks line 91, Pi entry 11,
CLI equality, keyboard focus, refresh, back and forward. The gap test
opens the same miss from the question list. Fresh-key discovery remains
covered in the browser, CLI and a scripted conversation.

Additional Chromium checks cover the rescore, a paused run resumed in a
second client, cancellation, and a failed CLI run with zero call allowance.
The test intercepts browser responses only for delayed or absent data,
inert markup, an unusually long question, 80 repeats and a mismatched
snapshot. These cases do not alter the archive. Browser checks verify
behavior and layout. Human comprehension requires separate evidence.
