# 03 · How does a reader get from a score to a defensible comparison?

**Recommendation.** Keep the grid and inspector. Give the reader an explicit comparison between two conditions that stays fixed as they move through the questions. Label which totals describe this selection. Test this before adding another screen.

This is a source walkthrough and comparison with published product guides. The [earlier study](../round-2/outcome.md) involved browser agents. It doesn't establish human usability of today's interface.

## Where readers go today

| Surface | What it does | Where readers might lose context |
|---|---|---|
| [Experiments](../../../src/ui/desk.js#L1) | Separates model evals, desk reviews and run history when execution is enabled. A model entry lets readers open misses, a task, one condition or all results. | Opening a condition hides the others. A reader looking for a comparison needs to discover Columns. |
| [Results](../../../src/ui/workspace.js#L98) | Shows repeats as marks, supports arrow keys and search, filters recurring misses and lets readers change the cell metric. Details describes the conditions. | The headline covers the experiment, column totals follow visible questions and [Usage](../../../src/ui/workspace.js#L505) covers all questions within visible conditions. They can all change meaning within one investigation. |
| [Inspector](../../../src/ui/workspace.js#L292) | Pins attempts, preserves expanded evidence and checks snapshots. Each [answer](../../../src/ui/views.js#L32) carries its own verdict, condition and trace gap. | Filtering redraws the grid without clearing the inspector. A selected answer can remain onscreen outside the filter. Mark this explicitly and offer “Show in results”. |

The [previous journey description](../round-2/journey.md) describes a separate Compare conditions view. Use the current source when planning navigation. Browser history retains the investigation, while the [URL](../../../src/ui/desk.js#L7) deliberately omits private selections. Back and sharing a link are different operations.

## One journey, before and after

**Today.** Open the historical experiment, choose Recurring, restrict Columns to P/H2 and C/H2, open adapt-1 and choose “Compare with a match”. That shortcut [searches for a successful answer](../../../src/ui/workspace.js#L325). It prefers a visible different condition, falls back to the first successful group and looks for the same repeat within that group. A success can therefore come from a hidden condition or different repeat. This helps find counterexamples but can change the question being answered.

**Proposed.** Select two named conditions once. Click “Missed every time” under the baseline, then open adapt-1. The [audited results](../audit.md) and [condition descriptions](../../../src/desk/trace.py#L107) give this state.

```text
Whole experiment    344/360 matches · 24 questions
Baseline  P/H2  Information supplied up front
Compare   C/H2  Model could run code
P/H2      [Any miss 6] [Missed every time 5 ✓] [Mixed 1]

5 questions shown    P/H2 0/15      C/H2 15/15
adapt-1              #1 #2 #3       #1 #2 #3
                     ×  ×  ×        ✓  ✓  ✓

adapt-1 · repeat 1 · expected 1,635              Next question →
P/H2  35,555 · line 91               C/H2  1,635 · line 93
      Recorded evidence                    Recorded evidence
```

Next question keeps the conditions and repeat number, including when both answers miss. If one record is absent, show the empty slot. Identical repeat labels alone cannot establish experimental pairing. Keep “Find a success” as a separate action that names the proposed condition and repeat before switching.

[LangSmith](https://docs.langchain.com/langsmith/compare-experiment-results#view-regressions-and-improvements) makes improvement and regression counts clickable and offers parallel traces. [Langfuse](https://langfuse.com/docs/evaluation/experiments/compare-experiments#inspect-results) connects score filtering to review of individual outputs and evaluator explanations. Borrow that continuity. Two fixed columns cost space and can obscure the third condition that explains an anomaly. Preserve the full matrix as the default with an explicit return from comparison. On phones, keep both result summaries above a switch between evidence panels.

## Follow-up assignment · interaction reviewer

> Read docs/eval-desk/research/03-experience.md, the linked UI sources and docs/eval-desk/operate.md. Produce a review document called `comparison-walkthrough.md` with current and proposed desktop and phone states, a keyboard route and a neutral test script. Use local records only. Keep the answers in a separate reviewer section. Test with independent readers if available, recording first responses and separating humans from browser agents. Mark untested claims explicitly. Check whether readers can distinguish 344/360 from 0/15, name both conditions without hovering and find the mixed question without counting marks. Include a case where success exists only outside the selected pair. Fail the design if it silently switches conditions, treats a missing record as a miss, or loses the filtered row on Back. Report the first wrong turn per task. Leave product code unchanged.
