# 4 · Analysis: selection, measure, comparison

**Outcome.** Every number in the desk and every number an agent gets back comes from one implementation. Every count opens its members. A selection someone hands over reopens the same records, or says that it can't.

Shared rules, the attempt contract and the hand-off format are in [README.md](README.md). This brief starts now, in parallel with brief 1. Work against today's records through the `experiment` and `observation` keys, and pick up the attempt contract when brief 1 publishes it.

## Where things stand

[minimum.md](../minimum.md) is the design: a **selection** (which records, at which snapshot, in which unit) and a **measure** (how to compute a value), composed by narrowing, grouping and opening. [composition.md](../research/composition.md) has the worked cases and the reasons behind them. `trials/desk/composition.mjs` is their executable check.

- `keys/experiment/source.py` implements `view:"selection"` with `by`, `measures`, `snapshot` and `limit`, and the Usage pane calls it.
- `src/ui/workspace.js` still computes membership and totals locally: the column filters around lines 54–60, the `failed`/`recurring`/`review` scopes around lines 191–222, and the success-substitution logic around lines 323–360.
- The same record can be found through Arc but not through the UI. The query `adapt-1|P|H2|1` is reproduced in [06-agent-access.md](../research/06-agent-access.md#reproduce-from-the-repository-root).
- "Find a success" can silently switch condition or repeat. See [market-research.md](../market-research.md), under *Keep two actions distinct*.

## What to build

1. **One authority.** `experiment` decides membership and totals. `workspace.js` keeps layout, navigation, pinning and keyboard handling, and renders what `experiment` returns. Every scope the grid offers (all, failed, recurring, review, search) becomes selection arguments.

2. **Units and predicates stay explicit.** A selection result names its unit (`task`, `attempt` or `judgement`), its predicate, and the set the predicate was evaluated against. "Every P/H2 repeat missed" selects tasks and keeps their other conditions. "Failed attempts" selects attempts. The heading the desk shows is built from those fields.

3. **Comparison is a view, not an object.** Selection arguments take `baseline` and `challenger` group names and return each group's value plus the difference, with direction and units. A group with unequal exposure, unknown totals or missing slots gets flagged and isn't differenced. Changing the challenger keeps the baseline and the selection.

4. **Opening a count.** Every nonzero count in a result carries enough identity to page its members in a fixed order at the same snapshot. A page is never a denominator.

5. **Reopening a selection.** A selection is its arguments plus a snapshot.
   - The desk encodes it in the URL. An agent returns it as JSON.
   - Opening one at a stale snapshot says it's stale and offers a refresh. It never substitutes newer records.

6. **Substitutions are labelled.** "Compare conditions" keeps the selected pair even when both fail. "Find a success" may choose another repeat or condition, and when it does it labels the substitution and shows both repeat numbers.

7. **Surfaces.**
   - **Key:** `experiment` and `observation`.
   - **Desk:** the grid, the comparison header, count drill-down and URL state.
   - **Agent:** the same arguments through `arc_ask`, as in [configure.md](../configure.md).

## Primitive budget

No new keys, types or link kinds. Measures and selection arguments are additions to `experiment`'s existing view. A new measure needs a definition with its units, its rule for missing data and its source, kept in `keys/experiment/meaning.md`.

## Acceptance checks

Run from a clean clone at the hand-off commit, with the historical source available as [operate.md](../operate.md) describes, unless noted.

1. `npm test` passes, including `test/composition.test.ts` and `test/desk.test.ts`.
2. **Composition still holds.** `node --max-old-space-size=48 --disable-warning=ExperimentalWarning trials/desk/composition.mjs` passes, now running against the shared implementation the desk uses.
3. **No local totals in the grid.** `workspace.js` computes no membership or totals. Show the diff for the three regions listed above.
4. **The worked cases, through the desk.** A browser check in `trials/browser`:
   - selecting "tasks where every P/H2 repeat missed" shows 5 tasks, with P/H2 at 0/15 and C/H2 at 15/15
   - opening the count lists 15 attempts
   - switching the measure to input keeps the 5 tasks.
5. **The input reversal.** Through `bin/arc ask` only: comparing C/H2 (baseline) and C/H3 (challenger) on input, by task, shows H3 higher on 12 of 24 tasks. Opening adapt-6 lists the six records, with 24,851 and 148,188 as the totals.
6. **Same results either way.** `adapt-1|P|H2|1` returns the same records through the desk search and through `experiment`.
7. **Selections travel.** A scripted agent returns a selection as JSON. The browser check opens it from a URL and shows the same member IDs. After adding a record to a disposable copy, the same URL reports a stale snapshot.
8. **Substitution is visible.** On adapt-1, "Find a success" from a P/H2 miss shows that it switched to C/H2 and shows both repeat numbers.
9. **Unseen question.** Answer "Which setups matched every reference despite tool errors?" using only existing keys and arguments. Either it works, or the hand-off names exactly which per-attempt field is missing and which key would have to supply it. Adding a new screen is not an answer.
10. **Scale.** The 240,000-group stream from `composition.mjs` still runs within the memory limit in check 2.
