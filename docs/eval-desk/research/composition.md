# Why this minimum holds up

[One-page direction](../minimum.md) · [Executable checks](../../../trials/desk/composition.mjs) · [Terminology](../../../GLOSSARY.md)

## What can we remove?

The original proposal made comparison and inspection separate features. That works for a known pair of attempts. It leaves unanswered how a reader invents a new comparison. Start with existing Arc representations and take things away until a concrete question breaks.

| Try removing | What breaks | Keep |
|---|---|---|
| A dedicated comparison object | Nothing when the same measure can be read across ordered groups. | A baseline choice in the view. Difference direction and units remain explicit. |
| Dedicated failure, leaderboard and cost screens | Nothing if a group stays selectable after counting or sorting. | Shortcuts to common selections. |
| A fixed evaluation → experiment → task → attempt → evidence tree | A tree is useful for browsing. A review can cite several attempts and an attempt can have several reviews. | Existing IDs and links. The tree is one route through them. |
| Selection boundaries | “Every repeat failed” becomes true for a mixed task after filtering away successes. | The unit selected, the predicate and the set it was evaluated against. |
| Named measures | Every reader has to rediscover whether input includes cache reads or a timeout counts. | A definition with units, missing-data rules and source. Reuse a key’s meaning and source. |
| The underlying members | A count can look right even when attributed to the wrong repeat. | A route back to records at the same revision. |
| The distinction between reading and executing | Opening a saved finding could start work or repeat an ambiguous dispatch. | The existing explicit command and operation identity. |

Raw code can express almost all the calculations. Making everyone write it moves the complexity into every investigation. Conversely a key per question makes the legend grow with every use case. Keep common operations visible and let a new calculation use the same records. Promote it when people repeatedly need its precise meaning or it can avoid expensive work at the source.

## Two ways through the same evidence

**A · Choose by one condition, measure across several.** Use the historical schedule, three repeats per task and condition. Select tasks where every scheduled P/H2 repeat missed. Require all repeats recorded. Retain those tasks' other conditions.

| Task selection | Tasks | P/H2 matches | C/H2 matches |
|---|---:|---:|---:|
| All | 24 | 56/72 | 72/72 |
| Every P/H2 repeat missed | 5 | 0/15 | 15/15 |
| Both a P/H2 miss and a match | 1 | 2/3 | 3/3 |

Filtering attempts first gives 16 misses and loses the two successful repeats on the mixed task. The question changed. This is why a task filter and an attempt filter need distinct labels. Selecting the five tasks because P failed also biases that subset. It locates examples and cannot estimate the general effect of switching conditions.

**B · Change the measure, then the grouping.** Use C/H2 and C/H3 across the whole schedule. Sum the logged uncached, cache-read and cache-write input once per attempt. Group by task and subtract H2 from H3. Keep positive differences. Open the largest and break it down by repeat.

| adapt-6 | C/H2 input | C/H3 input | Run log lines |
|---|---:|---:|---|
| Repeat 1 | 6,976 | 8,187 | 118, 120 |
| Repeat 2 | 8,903 | 69,799 | 238, 240 |
| Repeat 3 | 8,972 | 70,202 | 358, 360 |
| All repeats | 24,851 | 148,188 | Six records |

Sort by the difference in totals only for comparable exposure. The check rejects unequal counts, unknown totals and incomplete groups. Repeat numbers give a convenient display order. They do not prove a matched random seed. A comparison across experiments also needs evidence of equivalent tasks, inputs and scoring rules. The same task name cannot establish that.

## Which facts live where?

| Question | Existing authority | Consequence |
|---|---|---|
| What should have happened? | [Historical schedule](../../../src/desk/trace.py), [study and local schedules](../../../src/desk/read.py) | A blank intersection can be unscheduled. The retest has 17 checks across four conditions, not 68 expected results. |
| What happened? | [Observation](../../../keys/observation/source.py), [run and dispatch state](../../../src/runs/read.py) | A log can survive a missing trace. A call can be unresolved. Unknown usage cannot become zero. |
| How good was it? | Original score, [field grader](../../../keys/score/source.py), independent review | One Energy submission can score 1/6. Counting six attempts would corrupt reliability. Keep the rule version and evidence for each judgement. |
| What should we try? | [Execution command](../../../src/runs/command.ts), reviewed plan and limits | A rerun, ablation or simulation varies inputs to execution. A new environment may require real new machinery. A filter cannot supply missing evidence or permission. |

These are distinctions in what we know. They do not require a new store or one new arc type per row. The [desk catalog](../../../universes/evaluations.json) groups experiments by goal. The [Energy definition](../../../keys/evaluation/meaning.md) freezes a task and grading inputs. Sharing a title does not make the catalog an executable definition.

## From a question to a shared implementation

1. **Define selection once.** The [grid](../../../src/ui/workspace.js#L54) filters locally and Usage now calls the [shared selection](../../../keys/experiment/source.py). [This check](06-agent-access.md) covers their original disagreement over cell IDs. Make one implementation authoritative for membership and totals. Preserve the existing default response for callers. Let the UI render a result and keep layout, navigation and pinned panes local.
2. **Make the result reusable.** For a common selection retain the arc, snapshot, unit, criteria, ordered groups and measure definition. For an arbitrary calculation retain its source and inputs or explicit member IDs. A receipt hash alone cannot reproduce it. Reopening must check the returned snapshot. A mismatch is a stale result. A matching snapshot still requires separate trace and grader checks. Offer an explicit refresh, never silently substitute a successful peer.
3. **Keep the interface small.** A heading like “5 tasks where P/H2 missed all repeats” names the set. Columns label conditions. The measure picker changes the values. Open a count to see members. Back restores the selection. A pinned exception stays labelled outside the filter. For an agent, return the result and enough identity to continue. Only open detailed records when asked. No new query language is required to test this.
4. **Keep large reads close to the backing.** Begin with the existing schedule. For a large source, reduce groups there and page members in deterministic order at a fixed snapshot. A page must never become the denominator. Totals can stream over ordered groups. Exact global sorting, arbitrary regrouping and random access may need an index or a second pass. Measure those costs before changing storage.

## Verification and limits

From the repository root with the [historical source](../operate.md) available, run

```sh
node --max-old-space-size=48 --disable-warning=ExperimentalWarning trials/desk/composition.mjs
```

The offline check used public keys in a disposable home. It found the five recurring tasks, reproduced the input reversal, reopened the six source observations, checked reversed conditions, rejected a stale snapshot and exercised sparse study results and partial grades. A stress check streamed 240,000 task groups by repeating the 24 in memory. This exercises the reduction only. It does not simulate a large backing.

In the initial study the full experiment serialized to 73,002 bytes and the finding with references to both sides to 613 bytes in this run. That is one question’s output size. The full experiment still reached the script. Neither provider token savings nor better human understanding has been demonstrated.

**Next falsification.** Give a fresh reader a different question, such as “Which setups matched every reference despite tool errors?” They should be able to keep the matching tasks, switch to ask errors, and open the responsible attempts. If the data lacks per-attempt errors at that level, follow [recordedAttempts](../../../keys/recordedAttempts/meaning.md). If the task requires a new screen, a private join convention or retyping the scope, locate the missing operation before adding another feature. For formal comparisons use the [frozen protocol](../protocol.md#decision-and-later-gates).
