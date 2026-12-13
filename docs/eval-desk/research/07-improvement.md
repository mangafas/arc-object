# 07 · Did we improve the desk, the author or the test?

**Decision.** Give each proposed change a stated subject and a test that could reject it. A reader succeeding with an edited desk tells us about that version. To credit arcAuthor, show that a changed authoring method can generate a better desk from the same inputs. To credit a grader, show that it catches a defect while accepting a valid control.

## Three precedents

- [Sierra Explorer](https://sierra.ai/product/explorer) links findings to conversations and passes recommendations to Ghostwriter for implementation. Borrow the handoff. A reviewer should be able to open the observation that motivated a change and inspect the proposal separately. The product page does not establish an independent test of the resulting improvement.
- [Google DeepMind’s AlphaEvolve](https://deepmind.google/blog/alphaevolve-a-gemini-powered-coding-agent-for-designing-advanced-algorithms/) uses automated evaluators to guide successive coding proposals. That feedback is useful for objectively checkable properties like matching two counts. A passing count check leaves open whether an unfamiliar reader understood the denominator.
- [Anthropic’s Bloom](https://www.anthropic.com/research/bloom) compared 11 judges against 40 hand-labeled transcripts and tested whether its evaluations distinguished intentionally modified models from baselines. Apply both ideas here. Check reviewer agreement on real records and measure detection of deliberately introduced faults.

## A failure to learn from

In [Round 2](../round-2/verdict.md), an independent reviewer added a misleading 344/360 label above filtered rows representing 15/30. The original evaluator counted the correct row markers and accepted the wrong label. A revised check caught the false label and accepted a truthful one. Both versions examined the same underlying product evidence. The improvement belongs to the evaluator. Its parser still depends on the wording it saw.

[arcAuthor already asks](../../../author/arcAuthor.md) for distinct scopes to be visible and for a case where they disagree. Repeating that advice adds little. A specific development proposal would require the author to return a verification example for each aggregate, showing the selected records and how the denominator changes after one filter. An extra example costs author time and could encourage overfitting to familiar filters. Reject the proposal if it adds work without helping readers resolve a new ambiguity.

## Keep three comparisons separate

| Claim | Change | Hold fixed | Evidence needed |
|---|---|---|---|
| Better grader | Evaluation rule | Saved outputs and challenge cases | False accepts, false rejects and missing verdicts before and after |
| Better desk | Direct edit to the desk | Tasks, corpus, grading and reader constraints | Fresh independent readers on each version |
| Better author | One author instruction | Corpus, generation budget and evaluation protocol | Independently generated desks, then matched consumer tasks |

The [authorship brief](../03-author.md) separates the first generated desk from human edits. The [E0 protocol](../protocol.md) reserves eight instances for one sealed confirmation after development. Keep published desk reviews outside participant inputs. Once an example has informed a change, retain it as a regression check. Claims about human usability still require uncoached human readers.

## Independent follow-up assignment

> Prepare an offline review using author/arcAuthor.md, docs/eval-desk/03-author.md, docs/eval-desk/protocol.md, docs/eval-desk/round-2/verdict.md and trials/review/recheck.py. Return improvement-plan.md containing one proposed author instruction diff, a competing explanation, a version table for both desks and both graders, and a synthetic challenge matrix with predicted outcomes. Include a correct filtered count, a wrong count, an equivalent rewording and a missing record. Specify how a missing verdict stays visible. Reject any plan that credits a grader fix to the desk, treats a human edit as independent generation, or exposes confirmation material to the author. Use public development evidence only. Do not run participants, access restricted files, modify E0 or edit the product.
