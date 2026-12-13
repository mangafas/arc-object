# Isolated task orchestration with `flow`

`scripts/flow task` is the harness-neutral contract for parallel work. It
creates one Git worktree and branch per task, gives that task literal
repository-relative path ownership, scopes every checkpoint, and makes the
orchestrator the only integrator. `flow` never launches or depends on a model
CLI; Codex, Claude Code, pi, and other harnesses use the same commands.

The [verification research brief](FLOW-VERIFICATION.md) explores how to
check a proposed integration before it reaches `main`. The commands below
describe the current workflow.

## Lifecycle

The orchestrator starts tasks from the clean `main` checkout:

```sh
FLOW_AGENT=codex scripts/flow task start goal-03 \
  --harness codex \
  --owns src/core/home.ts \
  --owns test/home.test.ts

FLOW_AGENT=claude-code scripts/flow task start goal-05 \
  --harness claude-code \
  --owns src/arc/ui \
  --owns frontend/src/api

FLOW_AGENT=pi scripts/flow task start goal-09 \
  --harness pi \
  --owns src/arc/agent \
  --owns tests/test_agent.py \
  --depends goal-03 \
  --depends goal-05
```

`task start` prints the absolute worktree and never switches the root checkout.
Launch the chosen harness with that directory as its working directory:

```sh
worktree="$(FLOW_AGENT=codex scripts/flow task path goal-03)"
(cd "$worktree" && codex)
(cd "$worktree" && claude)
(cd "$worktree" && pi)
```

Those lines illustrate the shared launch contract; launch only the harness
registered for the task. The harness name is audit metadata, not a dispatcher,
so a deliberate handoff to another harness still works and emits a warning.

A worker checkpoints and hands back a ready task without landing it:

```sh
FLOW_AGENT=codex scripts/flow checkpoint -m "home: add transactional write"
# run the task's tests
FLOW_AGENT=codex scripts/flow task complete
```

The orchestrator integrates one ready task at a time from `main`:

```sh
FLOW_AGENT=codex scripts/flow task list
FLOW_AGENT=codex scripts/flow task status goal-03
FLOW_AGENT=codex scripts/flow task integrate goal-03 -m "add home transactions"
# verify the integrated result
FLOW_AGENT=codex scripts/flow task cleanup goal-03
```

An atomic integration lock in Git's common directory serializes task
integration and compatible legacy `flow land` operations. Dependencies must be
integrated before a dependent task can integrate.

## Ownership and safety

`--owns` accepts a file or directory prefix relative to the repository root.
Scopes use path components: `src/arc` overlaps `src/arc/ui`, while `src/arc2`
does not. Starting a task fails if its scope overlaps an active, ready, or
abandoned task.

Inside a task worktree, `checkpoint` verifies all staged, unstaged, deleted,
renamed, and untracked paths before staging anything. Every path must be inside
one registered scope. The same check runs over the whole branch before
completion and integration, so a manual commit cannot bypass ownership.
Generated paths such as `data/`
are ordinary owned paths in task mode; there is no implicit
runtime sweep.

While worker tasks are active, a legacy root-wide checkpoint or `flow start`
is refused. In a repository with no active tasks, the existing single-agent
`start` / `checkpoint` / `land` workflow remains available.

## Abandonment and recovery

Abandoning never deletes work or releases ownership:

```sh
FLOW_AGENT=pi scripts/flow task abandon goal-09
FLOW_AGENT=pi scripts/flow task status goal-09
FLOW_AGENT=pi scripts/flow task recover goal-09
```

`recover` recreates a missing registered worktree when its branch still exists
and changes an abandoned task back to active. If the branch is missing it stops
with metadata intact for manual inspection. Cleanup accepts only an integrated
task, refuses dirty worktrees, and verifies that the branch has not changed
since integration. A squash-integrated branch is deleted only from this
recorded state, not by relying on Git's `--merged` test.

## Local metadata

Coordination state is disposable and unversioned under
`$(git rev-parse --git-common-dir)/flow/`, shared by every linked worktree:

```text
flow/
  coordination.lock/          # atomic task-start ownership check
  integration.lock/           # atomic serial landing/integration lock
  tasks/<name>/
    meta                      # tab-separated scalar fields
    owned_paths               # one normalized repository path per line
    dependencies              # one task name per line
```

`meta` records `name`, `harness`, absolute `worktree`, `branch`, lifecycle
`status`, `base_commit`, creation/update timestamps, and—after integration—
`source_tip` and `integrated_commit`. Statuses are `active`, `ready`,
`integrated`, `cleaned`, and `abandoned`.

## Goals 02–11

For each goal, the parent orchestrator translates its Owned area into one or
more non-overlapping `--owns` arguments, copies dependencies from
`docs/goals/README.md`, starts the worktree, and launches a fresh harness there.
Workers return `ready`; the parent integrates in dependency order, runs the
wave's backend/frontend verification from `main`, then cleans integrated tasks.
Coordinated siblings still need disjoint ownership. If they truly share a file,
run them serially or assign that file to a dedicated integration task.
