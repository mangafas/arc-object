# Eval Desk · seven decisions for the next review

**[Start with the minimum scope](../minimum.md)**. The seven investigations are challenges to the same design. Use the [worked examples](composition.md) to check a proposed change. Open only the brief that bears on the question.

12 December 2026 · [Deterministic tests](deterministic-tests.md) · [Commercial walkthroughs](../market-research.md) · [Open the desk](../operate.md) · [Historical audit](../audit.md)

The [comparison screen](03-experience.md#one-journey-before-and-after) is one possible view of a selection. The [disputed grades](02-grading.md#what-the-desk-can-establish-today) test whether it preserves dissent. The [December roundup](late-2026.md) supplies external comparisons.

Six research agents investigated separate areas. The coordinating agent checked cross-client access and integrated the findings. Each brief stands alone, cites product or research sources, identifies relevant code and ends with an assignment for a fresh reviewer. The assignments are proposed work. No product changes have been made.

## Pick a review

| Investigation | Decision to make | Next agent returns |
|---|---|---|
| [01 · Eval design](01-evals.md) | Should a new experiment measure matches per attempt, reliability across repeats or supported answers per scheduled task? | `eval-contract.md` with a worked schedule and expected metrics |
| [02 · Grading and review](02-grading.md) | How can a justified abstention coexist with a historical miss? | `grading-review.md` with a reviewer form and disagreement ledger |
| [03 · Interface and navigation](03-experience.md) | Should the comparison stay fixed when another condition has a better answer? | `comparison-walkthrough.md` with desktop, phone and keyboard journeys |
| [04 · Data architecture](04-architecture.md) | When a run changes, should a reference reopen an old revision or warn that it changed? | `evidence-identity.md` with request examples and client checks |
| [05 · Execution and recovery](05-execution.md) | Which actions can run again after a crash, and what evidence permits them? | `recovery-matrix.md` with counts and allowed actions at each interruption |
| [06 · Agent and human access](06-agent-access.md) | What must an agent return so a person can independently recover the same selection? | `agent-handoff.md` with a finding and a machine-readable selection |
| [07 · Improving the system](07-improvement.md) | Did we improve the author, the desk or the evaluator? | `improvement-plan.md` with competing explanations and tests that distinguish them |

## One investigation to review together

Use the historical question “Which tasks failed consistently, and what would change our explanation?” as a common development case. Read the [audit](../audit.md) for the provenance. These are reviewer materials. Anyone who sees them has seen the answers.

1. **Choose the comparison.** P/H2 supplied information up front. C/H2 let the model run code. Among 24 tasks, P/H2 missed five on every repeat and a sixth once. The five recurring tasks give 0/15 versus 15/15. Across the entire experiment the result is 344/360. A useful screen makes it clear which records each number describes.
2. **Challenge the apparent win.** On line 96 a missing subtotal made a refusal defensible. On line 116 a match did not establish that code ran. Decide which facts are objective, which require a judgement and where the record ends.
3. **Hand it to someone else.** Give the second reader the selection, attempt and revision. Can they recover the same evidence, see an unavailable trace and tell whether anything executed? Try the [reproducible search discrepancy](06-agent-access.md#reproduce-from-the-repository-root).
4. **Test a change.** Try a fixed pair against today’s success shortcut. Include two failures, a missing slot and a success outside the pair. Record whether readers silently switched conditions, misread a denominator or confused evidence with inference. Use unseen tasks and separate readers for independent confirmation.

## Dispatching the next agents

Give each reviewer the [minimum scope](../minimum.md) and one numbered assignment. They can work in parallel. Use the paragraph below followed by the assignment at the end of that file.

> Test the design in docs/eval-desk/minimum.md on one question it did not anticipate. Try solving it with existing records and operations. Where does that become impossible, confusing or expensive? If you propose a new concept, show what else it unlocks and what we can remove. Return your assigned Markdown artifact in your response. Separate observed results from proposals and state what would disprove them. Use disposable offline fixtures. Leave the repository, published evidence, sealed materials and provider configuration untouched. No external evaluation runs or paid calls.

**Combine the results only after independent review.** Ask the following questions before turning a proposal into implementation work.

| Read together | Resolve before implementation |
|---|---|
| 01 + 02 + 05 | What happens to attempted accuracy, supported coverage and spend when one task has no answer? |
| 03 + 04 + 06 | Can two people reopen the same pair, subset and evidence without exposing private filters or silently switching to a newer run? |
| 07 + the proposed change | What stays frozen, who has seen the answers and which claim could a negative result disprove? |

For each decision, record the chosen option, strongest objection, deciding evidence, unresolved risk and next test. A reviewer who read these briefs can design a study but cannot provide an uncoached first-use result on the same cases.

## Verification and limits

The comparison counts above were checked with a fresh local home. The [search check](06-agent-access.md) ran the actual JavaScript filter against CLI results. The [composition](../../../test/composition.test.ts) and [worker](../../../test/runs.test.ts) suites passed all 12 tests together. These checks cover offline behaviour. The interface review used current source and prior study records. Human usability and paid execution remain open. Vendor capabilities come from public primary sources, without signed-in testing.
