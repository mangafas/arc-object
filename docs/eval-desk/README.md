# Eval Desk · implementation briefs

**Current work: [eval platform briefs](briefs/README.md).** Everything below is history.

Build a place where a person or agent can recover what we tried, inspect a surprising result, challenge the explanation and run the next experiment. Start with our own evidence. The first research subject is how well arcAuthor builds the very desk doing the measuring.

**First useful session** — “The old Arc spike reported 344 correct out of 360. Which tasks failed consistently? Show me an actual failure, what the model saw if we have it, and what it would take to rerun just that case.” Answer this from a clean start in the UI, CLI and an Arc conversation. A missing trace is a legitimate finding. An unsupported reconstruction is a failure.

[Configure an evaluation and inspect it from an agent](configure.md)

## Product research

**[Minimum scope · how one selection answers many questions](minimum.md)** · [Design checks and trade-offs](research/composition.md)

[Seven independent investigations and follow-up assignments](research/README.md) · [Commercial product walkthroughs](market-research.md)

## Historical slice · 12 December 2026

[Open and verify the desk](operate.md) · [Independent review](audit.md) ·
[Campaign decision](campaign.md) · [Continuity log](HANDOFF.md)

The first source is available for local investigation. No paid campaign
is authorized. Keep the review and answer-bearing materials out of future
participant environments.

## Round 2 · Using and testing the desk

[Launch the desk](operate.md) · [Results and remaining gaps](round-2/outcome.md) ·
[Independent review](round-2/verdict.md) · [Original instructions](round-2/README.md)

The desk includes its own evaluation and a scripted local task set.
The proposed paid calibration remains separate and unauthorized.

The first dispatch below records the original programme.

## Original dispatch

Give a fresh implementation agent the prompt below with one file from this table. Keep the same coordinator across handoffs where possible. Use fresh, restricted inputs for experimental participants. They should never inherit this planning conversation or the answer-bearing briefs.

| Order | Assign to | Start when | Return |
|---|---|---|---|
| [01 Evidence](01-evidence.md) | Evidence engineer | Now | Verified corpus, provenance and gaps |
| [02 Binding](02-binding.md) | Platform engineer | Now, using fixtures | Executable parity tests and shared discovery |
| [03 Author](03-author.md) | Authoring coordinator | 01 and 02 agree on one working slice | Frozen first desk and authoring record |
| [04 Experience](04-experience.md) | UI engineer | 02 supports a fixture | Tested human journey, then integrate 03 |
| [05 Runs](05-runs.md) | Experiment engineer | 01 and 02 stable | Local replay and bounded execution |
| [06 Research](06-research.md) | Independent evaluator | Design before 03, execute after 03–05 | Paired comparisons, key ablations and raw evidence |
| [07 Audit](07-audit.md) | Fresh reviewer | After every measured round | Independent verdict and next decision |

> Implement the assigned brief in docs/eval-desk. Read this index, AGENTS.md and the assigned file. Inspect current code and predecessor evidence before choosing a design. Own implementation, tests and the handoff. Use the shared Arc binding. Stay within the assigned scope. Return working paths, commands, observed results, unresolved gaps and the next unblocked assignment. Do not start an expensive campaign from this brief.

Start 01, 02 and the **design** part of 06 independently. The coordinator agrees literal file ownership before parallel edits, follows [FLOW-TASKS](../FLOW-TASKS.md) and owns shared declarations, integration and the handoff log. A single fresh agent can work sequentially instead. Respect existing working changes. Use scripts/flow exclusively. Keep provider wiring untouched.

## Checkpoints

1. **Historical slice.** One real source, one failure and one missing-evidence case work end to end. Run 07 on the slice before enlarging the corpus.
2. **Repeatable run.** Replay one recorded case locally, then run a tiny bounded pilot when a budget exists. Interrupted work survives restart. Inspect both via the same desk.
3. **Recursive round.** Freeze desk D0, author A0, corpus C0 and evaluator E0. Evaluate D0, record the observations, change A0 into A1, regenerate D1 from the same C0 and compare using E0. Audit independently. Preserve both desks.
4. **Transfer.** Test the frozen change on a previously unseen project. Archive a negative or inconclusive result with the same care as a win.

After each step record owner, input versions, outputs, test commands, observed failures, spend and next action in the [dated handoff](HANDOFF.md). Once the desk can read its own runs, link the handoff to the relevant ids. Keep raw histories, private prompts and generated stores outside version control. Commit small synthetic fixtures and reproducible import recipes.

Prefer existing keys, populations, graph links, runners and ordinary code. If a runtime gap blocks a real journey, show the failing case and make the smallest general change. The entities and capabilities in these briefs are questions the system must answer. The experiment is free to discover how many arcs and keys that takes.
