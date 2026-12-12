# Round 2 · One repair cycle

## C1 observations before repairs

Frozen 12 December 2026 at 16:41:22 UTC. The product file manifest in
`data/round2/candidate.sha256.product` matches 8a8d413. The original
independent records and this copy stay separate from the publication.

- At 16:43 UTC I paused a browser run after one case, resumed from the
  CLI, waited for completion, and found the first tab still saying
  interrupted, 1 of 4, with a Resume button. A refresh showed 4 of 4.
  See `data/round2/return-c1.json` and `C1-return.png`. A view that
  offers stale actions is misleading even when execution is idempotent.
- The same page says “1 provider calls”. A saved judgement says
  “1 of 1 checks”. An interrupted run can appear twice on its own
  overview. History makes two runs in the same minute hard to tell apart.
- The operational detail and its preview use a single label for both
  "provider" and a script. Rechecking the concern about single-repeat
  comparisons confirmed C1 already omits the Recurring filter there.
- The masked review found that a comparison placed the miss's evidence
  beneath the matched answer column. The label and disclosure were separate
  grid items. The reader cited the correct record despite the layout.
  See `data/round2/desk08/paired.png`.
- The evaluator opened a run URL in a fresh tab and got the historical
  overview. C1 stores selection only in history state. A public arc id can
  identify a run or study without exposing private arguments in a URL.
- Both masked readers counted outcomes by hand after filtering. Overall
  totals were accurate but the visible subset lacked its own figures.
  The shared representation needs counts per visible condition.
- P/12 and P/17. Condition metadata asserted actual delivery even in a
  missing archive. Label design separately from verified Pi delivery.
  Move that qualification to the answer itself, beside the setup.
- P/19 and P/22. “Provider calls” was confusing for the script, and
  “0 errors” in history is consistent with an incorrect answer but
  ambiguous. The reader compared raw JSON to verify that the saved
  first answer survived recovery. Label execution errors and expose
  completed cases and their original finish times.

## C2 changes

The experiment result now returns visible counts by selected condition.
The page prints them beside the filtered questions. Paired evidence runs
full width with its own condition and repeat. An unauthenticated archive
is flagged next to the planned setup. The rescore link describes the
separate judgement. Status shows local script calls and recorded cases,
and history distinguishes execution errors. The tab checks active work,
checks paused work for about a minute, and checks on return. A manual
refresh remains available with the last displayed time. The only public
URL field is the experiment or trial arc id. Opening that URL reads the
result without submitting anything. Filters and individual answers remain
local to the tab.

In Chromium, the assertions now include relative position of each evidence
heading, filtered counts, a missing archive qualification, recovery by
pasting the run URL in a fresh page and the original tab catching up.
The assessor's first results and all original test inputs remain in C1.
