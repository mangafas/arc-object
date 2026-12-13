# Eval Desk · commercial product research

[Minimum scope](minimum.md) · [December update](research/late-2026.md). Use the product examples below to test what the design can express.

12 December 2026 · Public product guides, illustrated walkthroughs and vendor descriptions, compared with the [current workspace](../../src/ui/workspace.js) and [independent historical audit](audit.md). No signed-in trials or usability testing. The ranking reflects fit for our work, not measured product quality.

**Start with Braintrust for the whole product, LangSmith for the comparison screen and Coval for reviewing the grader.** The most useful interaction across these products is making a summary number open the exact records behind it. For us that could mean clicking “5 tasks missed every time” and getting the fifteen attempts, with the comparison condition still visible.

## Screens worth opening, in order

| Product and visual reference | What to look at | What I would borrow |
|---|---|---|
| [Braintrust · Compare trials and Summary table](https://docs.braintrust.dev/evaluate/compare-experiments) | Group by input collapses repeated trials under their statistics. A summary cell opens its delta and filters. In diff mode a reviewer can choose a preferred output and leave a reason. | Let readers switch between a compact task summary and every repeat without changing the selection. Keep human preference separate from correctness. |
| [LangSmith · Expand details panel](https://docs.langchain.com/langsmith/compare-experiment-results#expand-details-panel) | Counts in each feedback column filter improvements and regressions. Open one row and toggle between details and parallel traces. With three or more runs, swap the challenger in the header. JSON and YAML support highlighted differences. | Pin a baseline once. Move through changed tasks with both sides visible. Keep the same two attempts selected when switching from answers to traces. |
| [Langfuse · comparison video](https://static.langfuse.com/docs-videos/compare-experiments.mp4) and [illustrated guide](https://langfuse.com/docs/evaluation/experiments/compare-experiments) | Filter by a score threshold, open a trace beside the table and annotate in place. Reviewers can [change row height, choose metrics and step through items by keyboard](https://langfuse.com/changelog/2026-10-19-experiments). | Keep the task list and current filter in view while correcting a judgement. Use a compact row for scanning and give long answers space on selection. |
| [Arize AX · Agent Graph and experiment comparisons](https://arize.com/blog/new-in-arize-ax-experiment-comparisons-better-data-visualization-and-a-dedicated-agent-graph-tab/) | Pin an experiment, inspect diffs, slide out a trace or switch to a graph of agent interactions. | A graph earns its space when a call delegates work or fans out. For one answer and a few tool calls, start with the ordered events. |
| [Inspect View · Sample details and epochs](https://inspect.aisi.org.uk/log-viewer.html) | Live results, separate messages, scoring and metadata, and an option to group all repeats of one sample together. This is a public research tool, outside the commercial shortlist. | The clearest reference for checking whether inconsistent results came from the model, a malformed call or scoring. Keep the scorer’s extracted answer visible beside the reference. |

## How close are they to Arc’s agent interface?

[Braintrust Loop and MCP](https://www.braintrust.dev/foundations/how-to-analyze-your-eval-results) let someone investigate experiments in natural language in the product or from a coding agent. [Arize Alyx](https://arize.com/products/alyx/) advertises generating datasets, optimizing prompts and running parallel experiments. These are direct precedents for asking an agent to do analysis and propose another run. A chat box by itself would add little here.

The more interesting test for Arc is whether the answer to a question can reopen **the same evidence** in the desk, CLI and conversation. The [project brief](README.md) goes further by evaluating the desk itself, changing the author and checking a new desk against frozen evidence. The sources reviewed here do not establish an equivalent end-to-end process. That is a research opportunity, not a claim of market exclusivity.

## Two useful comparisons from customer-service agents

**Coval · Did the agent fail, or did the grader get it wrong?** Its [Reports walkthrough with screenshots](https://docs.coval.ai/concepts/simulations/reports) shows a single table that groups by agent, then persona. Click a metric to narrow the table or expand an aggregate to inspect the individual simulations. In [human review](https://docs.coval.ai/guides/improving-metrics-with-human-review), follow a disagreement to the reviewer’s note, automated explanation and conversation. A revised metric can run on the labeled subset. Coval advises preserving the old results and checking whether the number of comparable pairs changed.

**For the desk**, group attempts by task and configuration. Keep the failed count and denominator visible when expanding a row. Give a disputed verdict two distinct actions, **Rescore saved answer** and **Run task again**. Show which cases support both scores and which lack evidence.

**Sierra · What should we investigate next?** [Explorer](https://sierra.ai/blog/explorer) suggests questions about changes in customer conversations, lets operators test a hypothesis across segments and hands recommendations to the agent builder, Ghostwriter. Separately, [Agent Studio simulations](https://sierra.ai/learn/how-to-test-ai-agents) exercise defined outcomes before release. This is a useful comparison for the desk’s relationship with arcAuthor. The public material does not establish that Sierra independently evaluates the interface doing the measuring.

**For the desk**, offer a question grounded in the selected experiment, such as “Which tasks failed on every attempt?” Open the matching attempts directly. Let a reviewer attach a counterexample and carry the disputed claim, evidence and proposed change into a new experiment.

## A concrete screen for our historical experiment

The [catalog](../../src/ui/desk.js) already shows accuracy, time, cost and missed questions. The [workspace](../../src/ui/workspace.js) already has recurring misses, repeat markers, keyboard navigation, pinned observations, evidence and rescoring. Keep those. Add one explicit comparison above the grid.

**P/H2 compared with C/H2** · P received pasted material without tools. C could run code and ask for data. Both used H2 handles listing IDs and keys. [Setup and evidence](audit.md)

| Historical result | P/H2 | C/H2 |
|---|---:|---:|
| Matched attempts | 56/72 | 72/72 |
| Tasks missing on every repeat | 5 | 0 |
| Tasks with mixed results | 1 | 0 |

These counts follow from the [audited records](audit.md). Make each nonzero count a filter. Keep tasks and attempts explicitly named. Five consistent failures account for 15 misses. The sixteenth belongs to a task that also passed twice. A reader should be able to see that distribution before opening a trace.

**Open adapt-1.** Show the question once. Under each condition show the repeat, answer, reference, recorded inputs, tool activity and scorer. Line 91 returned 35,555 against 1,635. Line 93 passed after a tool returned 1,635. The archive contradicts the old suggestion that source was missing. It cannot prove what caused the miss. A useful next experiment changes only the supplied breakdown. [Audit evidence](audit.md)

**Keep two actions distinct.** “Compare conditions” follows the selected baseline and candidate even when both fail. “Find a success” may choose a different repeat or condition. The [current selection logic](../../src/ui/workspace.js#L325) picks a group before it looks for a matching repeat. Label any substitution and show both repeat numbers. Matching numbers alone do not establish a controlled pair.

**Let the reviewer challenge the result.** Three [real cases](audit.md) make a better acceptance test than a clean pass/fail example.

| Record | Original result | What a reviewer needs to record separately |
|---|---|---|
| Line 96 | Miss | The total did not determine the requested subtotal. Abstaining was justified. |
| Line 112 | Match | A query named five sessions. The answer alone cannot establish scope compliance. |
| Line 116 | Match | Code was proposed. Execution was not recorded. |

Show the original score, evidence for the answer and evidence of the procedure independently. Preserve missing evidence as unknown. A new judgement should keep its own scorer version and link back to the saved attempt. A fresh run needs its own execution record. The [existing local worker](round-2/worker.md) already demonstrates the distinction.

## What to test next

1. **Comparison.** Can a new reader explain the conditions and find the five consistent failures and the mixed task without arithmetic? Try the current desk and the proposed comparison with different readers.
2. **Evidence.** Can the reader refute the missing-source explanation, notice an unmatched repeat and identify what remains unknowable?
3. **Review.** Can the reader mark line 96 as justified, preserve the historical miss and explain whether a model was called? Can another reviewer reopen that decision from a link?

Prioritize those before building a graph, a simulation editor or an agent that recommends fixes. The [last usability round](round-2/outcome.md) used browser agents. Unaided human comprehension remains open.

One stale reference to avoid in design searches is the old OpenAI Evals dashboard. [OpenAI’s trace grading guide](https://developers.openai.com/api/docs/guides/trace-grading) says that workflow shut down on 30 November 2026. Agents SDK trace inspection is separate.
