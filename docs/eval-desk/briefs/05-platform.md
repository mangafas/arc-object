# 5 · Agent interface, desk journey, platform eval

**Outcome.** A fresh agent and a fresh person can each define, run, inspect, judge and compare an evaluation with nothing but the platform in front of them. The platform also evaluates itself: every acceptance check from briefs 1–4 becomes a question in an evaluation that runs on the platform.

Shared rules, the attempt contract and the hand-off format are in [README.md](README.md). This brief starts after briefs 1–4 are integrated.

## Why the platform evaluates itself

Each of briefs 1–4 has its own verifier, but none of those verifiers sees the integrated system. Turning their checks into one evaluation gives three things:

- **Integration.** It re-runs every earlier check against the combined commit, where interactions between briefs show up.
- **A permanent gate.** Every future brief adds its acceptance checks as new questions. "Done" means the platform evaluation shows no unexpected red at the hand-off commit, compared against the last integrated commit, and the desk keeps that history.
- **A real subject that isn't Arc.** A repository at a commit, run through drivers, attempts, integrity checks, judgements and comparison. That tests the design in earnest, not just in a fixture.

## What to build

1. **The `check` driver.** It runs one command named in the definition, in a clean clone of this repository at the commit given by the condition. It records the exit code, the last 50 lines of output and the elapsed time as the attempt. No model is involved.
   - Commands come only from the reviewed definition. A grant can choose IDs, never commands.
   - Clones go in a temporary folder that is deleted afterwards.

2. **`universes/evaluations/platform.json`.**
   - **Questions:** every acceptance check from briefs 1–4 that runs offline, each with its command. A check that needs a browser or the historical source is a question whose `given` names that requirement. Without it, the result is `unknown`, not a fail.
   - **Conditions:** `baseline` and `candidate`, each a commit.
   - **Scoring:** the field scorer on `{passed: true}`.

3. **The legend.** An agent holding an evaluation arc should be able to act from the H3 legend lines alone. Rewrite the first line of each evaluation key's `meaning.md` so that it says what to ask for and what comes back. The milestone-6 failure is the test: every consumer fetched `source` and `markdown` before acting. Measure that fetch rate and bring it down.

4. **The desk journey.** In the UI, one person can do all of the following, each using the backend call an agent would use:
   - open an evaluation definition and see its questions, driver and conditions
   - start a run under a grant
   - watch state and usage
   - open an attempt and its integrity mark
   - add a judgement
   - compare two conditions, then open the members behind a difference.

   Definitions stay as files. The desk shows them and doesn't edit them.

5. **Docs.** Reduce `docs/eval-desk/` to:
   - `README.md`: the concepts (subject, driver, definition, attempt, judgement, selection, measure, grant) and the paths to define, run, inspect, judge and compare
   - `configure.md`
   - `attempt.md`
   - `briefs/`.

   Move everything else to `docs/eval-desk/archive/` unchanged, and fix the links into it. Update `GLOSSARY.md` and the layout section of `AGENTS.md` to match the code.

## Primitive budget

The `check` driver is the one addition. The case for it is the platform evaluation itself: a subject that is a command at a commit, which neither `arc-pi` nor `model` can run.

## Acceptance checks

Run from a clean clone at the hand-off commit.

1. `npm test` passes.
2. **The platform evaluation runs.** `arc run platform <all ids> --max-sessions 100`, with baseline at the commit where briefs 1–4 were integrated and candidate at the hand-off commit, runs every question. Paste the per-question results.
   - Every question that passed under baseline also passes under candidate, unless the hand-off explains it under **Disputed checks**.
   - Every `unknown` names its missing requirement.
3. **The gate catches a regression.** In a scratch flow task, revert brief 2's seal check and run the platform evaluation with that commit as candidate. The fake-tokens question goes red, and comparing baseline with candidate in the desk shows it as the one regression. Discard the scratch task afterwards.
4. **The platform evaluation is ordinary data.** Through `bin/arc ask` only, find `platform`, select its questions that were red in any run, and open one attempt's output. No repository paths are needed beyond the CLI.
5. **Fresh-agent check, scripted.** A codemode agent driven by the faux provider holds only `home` and is given this task: find the evaluation with the largest input difference between two conditions at equal score, open the worst case and return a selection. It succeeds using only `find`, the evaluation keys and the command.
6. **Fresh-agent check, live.** This one needs the orchestrator's explicit go-ahead and runs through the platform under a grant with `maxCostUsd: 2`. A real model session, with no repository access, gets the same task as check 5. Record:
   - whether it cites the right record IDs
   - its total input tokens
   - how many times it fetched `source` or `markdown` before its first data ask.

   Run it on both the old and the new legend lines, two repeats each. If the go-ahead isn't given, mark the check `not run`.
7. **Desk journey.** A browser check in `trials/browser` completes the journey in step 4 using the scripted provider, and the record IDs it ends on match those from check 5.
8. **Docs match the code.** Every link under `docs/eval-desk/` resolves. Every key, driver and command named in `docs/eval-desk/README.md` exists. List anything that didn't.
