# Local verification options for flow

13 December 2026

**Start with a command per project.** Let the project choose what to run and keep the decision about what can land in [flow](../../scripts/flow). Both `land` and `task integrate` already serialize integration. Neither currently requires a passing check on the combined tree. A background process would still need to solve that problem.

| Option | What it buys | When to choose it |
|---|---|---|
| Invoke existing commands directly | Arc already has [`npm test`](../../package.json) and a [strict TypeScript project](../../tsconfig.json). A Python repository could invoke its own test command. | Default. Reuse each project's dependencies and exit codes. |
| [just](https://just.systems/man/en/) | Named recipes, arguments and dependency checks across languages. | A project already uses it, or several commands need shared setup and ordering. Let flow call a recipe. Requiring a second command language everywhere would add installation and maintenance work. |
| [Watchexec](https://github.com/watchexec/watchexec) | Watches files and launches or restarts a command on changes. | Useful for mixed-language edits when developers keep waiting to start checks. Relaunching a compiler still pays its startup cost. For TypeScript, try [the compiler's own watch mode](https://www.typescriptlang.org/docs/handbook/compiler-options.html) first. |

All three can operate locally without a subscription. Keep interactive watch results advisory. An integration decision needs a completed run against the exact candidate, including any changes already integrated.

## Timing a real edit

On this Mac with Node 22.22.3, five invocations of `node_modules/.bin/tsc --noEmit` took **829 ms median**. Alternating those runs with the same command via `/bin/sh -c` gave **796 ms median** for the shell path. All ten passed. That small spread gives little reason to optimize the wrapper.

In a temporary copy of `src`, `test`, `package.json` and `tsconfig.json`, with the installed dependencies linked, `tsc --noEmit --watch --pretty false` reported clean after **1,103 ms**. Alternately appending `const flowProbe: number = "bad";` to `src/cli.ts` and restoring the file three times gave **291–333 ms** from edit to compiler report. All six verdicts matched.

This supports an optional warm compiler for repeated edits. The watch trial didn't measure full tests, concurrent worktrees, idle resource cost, or either third-party runner. Measure those before introducing a shared daemon.

## Two passing changes

For the [Flow research brief](../FLOW-VERIFICATION.md), I copied `author/`, `bin/`, `keys/`, `src/`, `test/`, `universes/`, `package.json`, `package-lock.json`, `home.json` and `tsconfig.json` into a temporary directory. No user data, existing dependencies or repository metadata came across. On macOS arm64, Node 22.22.3 and npm 12.0.1, `npm ci --offline --no-audit --no-fund` with a populated package cache took 1.58 s. In that directory, run the following with a fresh temporary `ARC_DATA_DIR` and no other Arc overrides.

```sh
node_modules/.bin/tsc --noEmit &
types=$!
npm test
tests=$?
wait "$types"
types_result=$?
test "$tests" -eq 0 && test "$types_result" -eq 0
```

Three runs on the unchanged copy took 3.28, 2.81 and 2.77 s wall time, excluding installation. Each passed all 41 tests. These are individual observations on one machine.

Make these edits only in disposable copies. Start each row from the same source. In the second experiment installation took 1.27 s.

| Variant | Edit | Type check | Test result | Combined time |
|---|---|---|---|---|
| Control | None | Pass | 41/41 | 2.86 s |
| A | In [legendLine](../../src/core/find.ts), replace `.map((l) => l.trim()).find(Boolean) ?? ""` after the split with `[0].trim()`. | Pass | 41/41 | 2.82 s |
| B | Prefix the `events` meaning with a newline in [the fixture](../../test/fixture.ts). Update only its exact raw Markdown expectation in [core tests](../../test/core.test.ts). | Pass | 41/41 | 2.87 s |
| A and B | Both edits | Pass | 39/41 | 2.81 s |

The combined copy failed the legend test and the [H3 working set test](../../test/harness.test.ts). A first trial of B alone also failed the raw Markdown assertion because I had changed its input without updating that expectation. The corrected B above preserves both legend assertions. This demonstrates an interaction between disjoint edits. No integration command ran against the working repository.

## What to borrow

- [T3 Code's local checker](https://github.com/pingdotgg/t3code/blob/main/scripts/check-changed.ts) offers compact output and scopes checks to edits. Measure what selection would save on Arc before maintaining a dependency map.
- [T3's replay refactor](https://github.com/pingdotgg/t3code/pull/53427) shares production orchestration with tests. Let both human and agent requests exercise the same verification path.
- [Lauren Tan's refactoring playbook](https://github.com/cursor/plugins/blob/main/pstack/skills/poteto-mode/playbooks/refactoring.md) captures observable behavior before moving code. For Flow, pin what consumers see when a task fails or is interrupted.
- [GitHub's merge queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue) tests changes against the latest target and earlier queued changes. The relevant local question is when the integration lock must be held.
