# Flow verification service · research brief

**Decision for the maintainer** — How much should `scripts/flow` do to tell a person or agent whether a change is safe to integrate? Use `arc-object` first. Show what we gain by keeping a process running, sharing work between agents or moving verification to a separate machine. Include the option of doing none of those.

**Commission** — Research the alternatives, invoke them on real changes and bring back a choice. Temporary implementations belong in disposable directories. Leave the working repositories, integration policy and deployment targets unchanged. The build brief comes after the decision.

## The failure to beat

Two agents can own disjoint files, pass every check and still break the product together. In a [local Arc experiment](research/flow-verification-options.md#two-passing-changes), each change passed 41 tests. Together they passed 39. TypeScript accepted all three versions.

[Flow](../scripts/flow) already handles ownership, checkpoints, dependencies, recovery and an integration lock. Both `land` and [`task integrate`](FLOW-TASKS.md) can currently commit a squash without testing its result. The lock serializes writers. The missing fact is whether **the exact tree about to become main** passed the required checks.

Start with a local, on-demand command. Arc's whole test and type-check run took about three seconds here. A more elaborate option has to earn its cost.

## What people and agents need

| Question | Proposed interaction to try |
|---|---|
| Did my edit break anything? | `scripts/flow check` runs against the working tree. Return the first useful failure quickly. Explain what was skipped. |
| Can this checkpoint land on current main? | `scripts/flow verify` exercises the proposed combined tree in isolation, records exactly what ran and leaves the checkout alone. |
| Why is my task blocked? | Existing `status` shows what failed, what changed since verification, one command to reproduce it and where to inspect the evidence. |
| Can I integrate now? | Existing `land` and `task integrate` use the same decision. An intervening change invalidates approval. Checkpoint and recovery stay available while red. |

These are candidate interfaces. Compare explicit verification with automatic verification at integration. Keep the path with fewer things to remember. Show a terminal transcript and a compact machine-readable version of the same failure. A fresh agent should be able to reproduce it without reading the service source or receiving a full log.

## Options to compare

| Option | Experiment | What would justify it? |
|---|---|---|
| A · Flow invokes project commands | Run the whole project check on demand. Compare checking under the integration lock with preparing a candidate outside it and rechecking identity under the lock. | Default if it catches every required failure within budget. |
| B · Local background worker | Try existing watch support first. Submit duplicate requests, edit while a run is active, cancel and restart. Measure idle cost, queue time and stale results. | Repeated waits or duplicate work fall enough to justify another process and its recovery path. |
| C · Independent CI runner | Replay the same command and evidence format from a fresh checkout. Investigate a local isolated runner and one hosted option. Price private use from primary sources at observed volume. | A separate trust or reproducibility requirement that A and B cannot meet. |

Use the [initial research](research/flow-verification-options.md) as a starting point. Compare a shared versioned executable behind the existing wrapper with a repository-local implementation. Show how a second project adopts, pins, upgrades and removes it. Count the files, dependencies and instructions it must own. Avoid inventing a workflow language for commands the project already has.

**Work out which evidence can be reused.** Flow squash-merges, so the worker commit and final commit normally differ. Try binding a result to the base, proposed tree, reviewed check definition, toolchain and external inputs. Show when it is safe to reuse that result and what forces a rerun. If a command reads commit metadata, include that dependency. A retry must leave the original failure visible.

## Run the investigation

1. **Establish the control.** Read the repository instructions and trace both integration paths. Record revisions, machine, tool versions, dependencies and the exact commands. Run Arc's existing tests and type check concurrently. Measure setup separately. Compare one-file feedback with the full suite. Include a change to a dynamically loaded key that a TypeScript import graph would miss.
2. **Try to fool each option.** Repeat the two-change experiment in both orders. Advance main after verification. Change the candidate, a required check or a lockfile. Delete the only test for a promised behavior. Kill a run, time one out and omit a prerequisite. For each, show the observed decision and evidence. A missing required result, stale pass or interrupted run must never authorize integration. Explain who can change the rules and how a candidate weakening its own tests is detected.
3. **Exercise the real product.** Use [the binding journey](../test/binding.test.ts) to compare CLI, UI server and codemode against the same home. Distinguish that from driving a real browser. Try one independently specified behavior check through the public interface. For a structural claim, show what disappears and verify every remaining caller. Report behavior, architecture and unverified intent separately.
4. **Prove portability.** Repeat pass, failure and stale-result cases in a tiny Python standard-library project with no Arc dependency. Then try `eval-desk` with an explicit core revision. A changed sibling revision must invalidate the pair's result. Keep project knowledge in project commands. Arc core must work without the desk. Where available, let the desk inspect records through its existing evaluation machinery. Never require the platform to run itself recursively.
5. **Draw the delivery boundary.** Show how to identify the exact verified release, smoke-test it in a disposable home and return to the previous known-good version. Treat persistent data compatibility separately. Identify what would need a human decision or an independent runner before any real deployment.

Use existing `flow` operations for repository work. Run destructive trials only on disposable copies with no remotes or credentials. No paid calls, hosted jobs, public uploads or live releases. Name anything that could only be researched. A clean directory alone does not isolate untrusted code.

## How to decide

Disqualify options that accept a known broken or stale combination, lose work on interruption, require a paid service for ordinary checks or embed Arc-specific rules in the shared implementation. Record untested properties as unknown. Separate what a cooperative local tool can enforce from what requires an independent authority.

For survivors, compare time to first actionable error, total elapsed time, peak and idle memory, concurrent worktrees, bytes returned to an agent, setup effort and ongoing maintenance. Aim for **under 3 s for edit feedback, 30 s for Arc verification and 2 min for the paired project**. These are proposed targets. Report misses. Run the same workload, alternate option order, separate fresh setup from warm runs and publish sample counts, medians and ranges. Keep raw timings. A few repetitions cannot establish a reliability guarantee.

## Bring back a decision

Deliver one page with a recommended option, its strongest alternative, the evidence that would reverse the recommendation and the smallest build worth trying. Attach reproducible commands, timings, the failure matrix and one example result showing inputs, check identity, outcome, reason, elapsed time, evidence location and replay command. Compare successes with the deliberately broken cases. Distinguish measurements from estimates.

Leave three choices for the maintainer. **Where should checks run? Which checks should block integration? Where should Flow stop and release automation begin?** Give a default and its cost for each. Stop before implementation.

### Invocation for a fresh research session

> Read `AGENTS.md`, `docs/FLOW-VERIFICATION.md` and its linked research notes. Run the investigation with arc-object as the first project. Compare the alternatives on the same changes, show me the actual failure reports and recommend the smallest option that meets the constraints. Keep the experiments disposable. Bring me the three decisions before changing Flow.
