# 01 · What does a successful task prove?

**Decision for the reviewer.** Keep historical answer matching as a record of the old experiment. For a new comparison of Arc configurations, make the primary question “How often did a scheduled task produce a supported answer, and at what input cost?” Require a written definition of success for each task before scoring it. The [E0 protocol](../protocol.md) already specifies this for calibration. The opportunity is to make the distinction visible and testable across the desk.

## Three lessons from external practice

- [LangSmith’s evaluation guide](https://docs.langchain.com/langsmith/evaluation-types) distinguishes benchmarking on curated cases from checking individual components. For Arc, separate a regression suite of known failures from a sealed set that measures transfer. Once a case has guided the author, a pass demonstrates repair on familiar material.
- [Anthropic’s agent evaluation research](https://www.anthropic.com/research/demystifying-evals-for-ai-agents) distinguishes a transcript from the state the agent achieved. For a desk recovery task, inspect the durable run and saved attempts after reopening. For an evidence question, resolve the cited records. Only require a specific tool when its use is itself part of the task. Enforcing one preferred sequence would reject equally valid solutions.
- [Inspect’s scoring metrics](https://inspect.aisi.org.uk/metrics.html) combine repeated attempts within each sample using an explicit rule. The mean and the chance of at least one success answer different questions. A user who receives a single answer cannot count on picking the best of three.

## Worked example from the historical desk

The [independent audit](../audit.md) found 56 matches in 72 P/H2 attempts. Each of 24 tasks ran three times. Five tasks missed every time, one matched twice and eighteen matched every time. These are three valid descriptions of the same records.

| Question | Observed result | Interpretation |
|---|---:|---|
| How many attempts matched? | 56/72 | 77.8% of recorded answers |
| How many tasks ever matched? | 19/24 | 79.2% showed some success |
| How many tasks always matched? | 18/24 | 75% matched on all three tries |

These are descriptive counts. Three trials cannot establish future reliability. Also, [line 96](../audit.md) missed the reference but correctly identified an unavailable subtotal. On line 116 the answer matched and the transcript showed proposed code without recorded execution. Keep both historical scores. A new rubric must specify whether the task requires reporting a number, explaining an evidence gap or running a computation. The counts above cannot establish supported coverage.

## What to freeze and compare

Define a case by an immutable source version, task ID, family, development or confirmation split, required observable outcome, acceptable evidence, any mandatory procedure and the fact that would change the answer. Keep the reference and grading rules outside participant access. Include changed-input twins and cases where evidence is missing. A correct abstention on both an answerable case and its incomplete twin is impossible under this design.

The [experiment key](../../../keys/experiment/source.py) already counts scheduled and attempted slots separately. The [catalog](../../../src/ui/desk.js) computes accuracy over attempted slots. In a synthetic run with two supported matches and one unstarted slot, attempted accuracy is 2/2 and scheduled coverage is 2/3. Report both and mark the comparison incomplete. Unknown usage stays unknown.

For the [proposed calibration](../campaign.md), compare the same instances across four configurations under matched caps. Average repeats within task and keep twins together for uncertainty. Those 32 slots represent four development instances. They can expose cost or feasibility problems. A performance verdict needs the separate confirmation stage in E0. Whole configurations bundle many changes, so attribution to one key requires a later controlled ablation.

## Independent follow-up assignment

> Review the evaluation design offline. Read docs/eval-desk/{protocol,audit,campaign}.md, keys/experiment/source.py and src/ui/desk.js. Produce a standalone eval-contract.md with a field dictionary, a synthetic schedule and hand-calculated expected results. Include a matched answer with missing execution evidence, justified abstention, an unstarted slot and a changed-input twin. Verify that dropping a slot fails reconciliation, reversing repeat order leaves task metrics unchanged, an unobserved procedure cannot earn required procedure credit, and one constant response fails at least one twin. Reproduce 56/72, 19/24 and 18/24 using the public audit. Identify which fields require fresh evidence and which can be derived today. Do not open sealed materials, change E0, call providers or edit product code.
