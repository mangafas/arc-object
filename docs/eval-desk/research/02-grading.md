# 02 · Can we defend a grade?

**Recommendation.** Keep the recorded match beside an independent review. Let a reader open the evidence for each judgement, see dissent and tell which rule changed. Begin with a small offline review of saved answers. A new agent run would introduce another variable.

## What the desk can establish today

The [historical reader](../../../src/desk/trace.py#L135) recognizes four explicit abstention phrases and retains the original correctness flag. This classifies a response without deciding whether declining was justified. [Rescore](../../../src/runs/worker.py#L105) checks the pinned scorer digest and runs that scorer on a stored answer. It can verify reproducibility. It cannot settle a disagreement about the rule itself. The [study renderer](../../../src/ui/views.js#L48) already displays dissent, a useful precedent for a review attached to one answer.

Consider three [audited records](../audit.md). The review questions below apply to a retrospective analysis. Preserve the historical task definitions.

| Line | Original | Review question | Defensible finding |
|---|---|---|---|
| 96 | Miss | Was the subtotal recoverable? | The supplied total of 33,339 admits many splits. The explanation identifies the gap. Flag a justified abstention while retaining the miss. |
| 112 | Match | Did the request stay in scope? | The query names five sessions. That establishes a scope concern even though the result matched. The evidence cannot tell us that all five returned rows. |
| 116 | Match | Was the proposed code executed? | The archive shows a proposal. Execution remains unverified. A rubric requiring logged execution would withhold procedure credit. |

## How to review and calibrate

1. **Choose the least restrictive check that tests the claim.** [LangChain AgentEvals](https://github.com/langchain-ai/agentevals) supports strict, unordered and partial tool-call matching. Strict order catches a skipped prerequisite but rejects legitimate alternate routes. For a required calculation, verify the engine, inputs and successful invocation. Enforce an order only when the task requires it.
2. **Collect votes before showing the existing judgement.** [LangSmith queues](https://docs.langchain.com/langsmith/annotation-queues) support individual rubrics and side-by-side preference. Start with an individual vote per dimension. Both outputs can be wrong even if one is preferable. Follow [Arc’s E0 protocol](../protocol.md#judgement-and-accounting) for masked reviewers, result, evidence, applicable procedure and third-reviewer adjudication. Keep an unresolved dispute open. A skipped procedure requirement and an inapplicable one must remain distinguishable.
3. **Check the grader against a fixed set.** [Coval’s review guide](https://docs.coval.ai/guides/improving-metrics-with-human-review) checks reviewer disagreement first, then repeats the revised metric on the same cases. Report false passes, false failures, excluded cases and comparable counts per dimension. For example, 8/10 becoming 8/8 because two disagreements disappeared from the export provides no evidence of improvement. Preserve the ten IDs and flag two missing judgements. Test changes on separate unseen cases before claiming general improvement.

## Independent follow-up assignment

> Design an offline grading review for Arc. Read docs/eval-desk/protocol.md (Judgement and accounting), docs/eval-desk/audit.md (lines 96, 112, 116), src/desk/trace.py and src/runs/worker.py. Return a self-contained grading-review.md with a blank reviewer form, a separate worked adjudication ledger and a before/after disagreement table. Use synthetic votes clearly identified as such. Include attempt ID, snapshot, rubric version, evidence locator and reason per vote. Show that changing a vote preserves the original score, an absent trace cannot earn required execution credit, a split vote stays unresolved until adjudication and a missing case cannot inflate agreement unnoticed. Leave frozen material untouched. No evaluation provider calls or product changes.
