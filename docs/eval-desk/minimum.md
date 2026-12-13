# Eval Desk · minimum context, maximum knowledge

**Every number should open the records behind it. Every set of records should be usable for the next question.**

## What to build

Start with the whole experiment. The grid and Arc clients share two ideas. A **selection** says which records at which revision. A **measure** says how to compute a value from them.

| What I want | What I do |
|---|---|
| Which records matter? | Narrow the selection. Keep the unit explicit, e.g. tasks, attempts or judgements. |
| What changes the answer? | Break it down by a property. Read the same measure for each group. Each group is another selection. |
| Why this value? | Open its members and the rule that produced it. Follow an observation to the evidence or the gap. |

Switching from matches to tokens keeps the same tasks. Selecting “tasks where P missed every repeat” keeps the other conditions on those tasks. Selecting “failed attempts” drops the successes. Name the selection so the difference is obvious.

## A real question this unlocks

Did adding a key guide save input when the answer was already right?

| Historical Step 4 | C/H2 · names | C/H3 · names and guide |
|---|---:|---:|
| Reference matches | 72/72 | 72/72 |
| Input tokens, all 24 tasks | 1,164,155 | 1,095,055 |
| Input tokens, adapt-6 alone | 24,851 | 148,188 |

H3 used **69,100 fewer tokens overall** but more on **12 of 24 tasks**. Break down by task, sort by the difference and open the largest increase. On adapt-6 the three H3 attempts used 8,187, 69,799 and 70,202 input tokens. Explaining why they grew requires more evidence.

Comparison shows groups under one rule. A leaderboard orders them. A regression filter keeps groups whose measure worsened. Each is a shortcut through the same operations.

## What must stay distinct

- **Planned work, observed work and judgements.** One scheduled slot can have no answer. One answer can have six graded fields or conflicting reviews. Count the right thing.
- **Inspecting and acting.** Freeze selected inputs, conditions, repeats, grading rule and limits into a plan. Only a command starts work. Change the grader to reassess saved answers or one condition to test a hypothesis. Keep the originals.
- **Evidence and explanation.** Show how a value was computed. Mark causal explanations as hypotheses until a controlled change tests them.

## First implementation

[Configuration, agent calls and current limits](configure.md)

Unify how [the grid](../../src/ui/workspace.js) and [experiment](../../keys/experiment/source.py) select records and compute totals. Let a reader narrow a group, change the measure, then open its evidence without losing scope. Reuse [observation](../../keys/observation/source.py) and the existing command path. Keep common actions one click away. Use ordinary code for an unfamiliar calculation.

**Acceptance test.** A fresh reader and a scripted Arc client can reproduce the [worked comparisons](research/composition.md), change one dimension and reopen the same records. Check an unseen question before claiming better usability or lower context cost.
