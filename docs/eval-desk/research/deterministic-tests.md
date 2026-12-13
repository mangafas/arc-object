# How people run deterministic tests and what Arc should preserve

Research through 12 December 2026 · [Eval Desk](../README.md)

**Keep the project’s test command. First prove that Arc can explain one run without changing its meaning.** A developer needs to know what actually ran, where it stopped and what to run next. A reviewer needs to know what changed relative to a named baseline. An agent needs the same answers in a small, verifiable result.

Two experiments below changed the priority. In one invocation Node reported five results, but only two test bodies actually ran. A direct mapping of two of those results into Arc would count both a skip and a todo as attempted. A comparison screen built on those counts would mislead us.

## What is the go-to approach?

There are several choices hiding inside “run tests”. A **runner** executes a case. **CI** decides when and where it runs. An **assertion** decides whether the observed result meets a rule. A **merge policy** decides what a failure blocks. Teams can change one without changing the others.

| Decision | Evidence through December | Implication for Arc |
| --- | --- | --- |
| Which runner should we understand? | In the [2026 Stack Overflow testing question](https://survey.stackoverflow.co/2026/technology/data/code-test), 10,604 respondents reported extensive work over the preceding year. pytest reached 28.0%, Playwright 24.9%, JUnit 21.4%, Jest 20.8% and Vitest 19.4%. | Recognize the project’s runner. Start with [Node here](../../../package.json). For transfer, try a Python project and a browser suite with retries. |
| Where should results come from? | [TestMu AI, November 2026](https://www.testmuai.com/research/state-of-ai-in-quality-engineering/) reports 74% using multiple frameworks, with cloud CI runners (31%) and local machines (27%) the leading environments. On a separate autonomy question 22.7% selected fully manual triggers. | Accept evidence from a developer’s shell as well as CI. A manually started suite can still have deterministic assertions. |
| Where do people investigate? | In the [JetBrains CI/CD Tools Adoption Survey](https://blog.jetbrains.com/teamcity/2026/10/state-of-cicd-2026-report/), 598 respondents overall, respondents could report multiple ways colleagues interact with CI. Web UI reached 64%, vendor CLI 37%, MCP or agent skills combined 28%. | Make the same case addressable in the desk, CLI and an agent conversation. No evidence here that people want to abandon their existing tools. |

**Limits of these numbers.** Stack Overflow grouped testing with reliability and maintenance tools and allowed multiple choices. Playwright and pytest can coexist. The percentages are neither shares of executions nor adoption within a language. JUnit use says nothing about the prevalence of JUnit XML. TestMu collected 228 responses on 14–15 September from its community, skewed toward QA, India and SaaS. Item and subgroup sizes are not all published. These sources cannot establish a universal default or the proportion of tests that really are deterministic.

## How the workflow changes with the stakes

These are documented team practices and implementations. The frequency of each practice across the industry is unknown.

| Moment | What a team actually does | What a result needs to carry |
| --- | --- | --- |
| Edit and check | [OpenAI’s Python Agents SDK](https://github.com/openai/openai-agents-python/blob/main/tests/README.md) recommends scripted models for provider-independent behavior. Its local suite parallelizes safe tests, then runs serial cases separately. [CI](https://github.com/openai/openai-agents-python/blob/main/.github/workflows/tests.yml) checks changed files and varies Python version. | Selected files, runtime, worker mode and whether a provider was scripted. A passing isolated case may miss shared-state failures. |
| Get early review feedback | [GitLab’s own pipeline](https://docs.gitlab.com/development/pipelines/) selects likely relevant Jest and RSpec tests before approval and broadens to full suites after approval. | Which selection ran and why. A focused pass cannot establish that the full suite passed. |
| Block a risky change | [Shopify, August 2026](https://shopify.engineering/mobile-e2e-testing), put a small set of merchant journeys in blocking mobile CI. It redesigned interaction helpers to check intermediate outcomes and reported individual test successes rising from 50% to 98% of runs. | The first unmet condition, the failing step and the environment. Individual success rate cannot tell us how often the whole PR passed or whether each failure was a flake. |
| Diagnose a surprising failure | [GitHub’s monolith team, 2020](https://github.blog/engineering/engineering-principles/reducing-flaky-builds-by-18x/), retried in the same process, with a shifted clock, and on a different host. Each retry tested a different explanation. | The original failure, which variable changed and the outcome of each attempt. A changed host is evidence for investigation, never proof of a specific cause. |

The tools already cover useful parts of this loop. [pytest](https://docs.pytest.org/en/stable/how-to/cache.html) can run failed tests alone or first. [Playwright](https://playwright.dev/docs/test-retries) distinguishes a retry pass from a first pass. [GitLab reports](https://docs.gitlab.com/ci/testing/unit_test_reports/) show new, existing and resolved failures with a fallback when target data is missing. Arc should justify itself on a question that crosses these boundaries, such as whether a passing local rerun exercised the exact check that blocked review.

## How much do people care?

**What they say.** The [TestMu survey, chapter 6](https://www.testmuai.com/research/state-of-ai-in-quality-engineering/) asked for the single biggest waste of QA time. Maintenance led overall at 19.3%, followed closely by flaky tests at 18.7%, reviewing AI output at 17.6% and setup at 17.1%. QA respondents most often chose flakes (25%). Developers most often chose environment or test-data setup (22.4%), ahead of maintenance (20.7%) and flakes (12.1%). These are first choices, not time shares. There is little basis to rank the close overall results confidently.

**What they tolerate.** In [Parry et al., 2022, table 2](https://philmcminn.com/publications/parry2022a.pdf), 170 survey respondents who encountered flakes at different frequencies reported different levels of concern. The at-least-monthly group agreed more strongly that they might ignore real failures (2.32 versus 1.96 on a 0–3 scale). The study measured self-reported attitudes and cannot establish that exposure caused people to ignore failures.

**What they spend.** A [five-year industrial study, ICST 2024](https://conf.researchr.org/details/icst-2024/icst-2024-industry/1/Cost-of-Flaky-Tests-in-CI-An-Industrial-Case-Study) estimated a lower bound of 2.5% of productive developer time on one commercial project. Investigation cost 1.1%, repair 1.3% and tooling 0.1%. Reruns were so inexpensive relative to manual investigation that the team moved toward automation. For a cheap, isolated check, retrying can be rational. Preserve the first result and measure local costs before adopting a retry policy.

**What CI logs show.** Two studies measure different kinds of repetition.

- **Across revisions.** [Shirakawa et al., ESEM 2026, table 2](https://drops.dagstuhl.de/storage/00lipics/lipics-vol394-esem2026/LIPIcs.ESEM.2026.24/LIPIcs.ESEM.2026.24.pdf) followed 27 frequently tested Python and Java projects from 21 December 2025 to 20 March 2026. Only ten had observed failures. Four had a test fail on consecutive revisions, accounting for 42.9% of all observed failure events. A few projects drove the pooled result. Persistent failure deserves a history even if the test behaves consistently every time.
- **Within a build.** [Ge and Zhang, February 2026 preprint, §§3–4](https://arxiv.org/abs/2602.02307) used 2023–24 GitHub Actions data from 1,960 Java projects. After excluding approval-triggered repeats, 35,634 of 52,610 rerun builds had a job with both success and failure. The sample is selected for reruns and includes network and dependency failures. That 67.73% cannot estimate the chance that a random test is flaky. The abstract and results also disagree on affected project counts, so use the explicit build counts.

**What we still do not know.** None establishes a universal wait-time budget, acceptable flake rate, required coverage threshold or willingness to pay for a new desk. [CircleCI’s 2026 report, pp. 12, 15 and 27](https://circleci.com/landing-pages/assets/2026-state-of-software-delivery-report.pdf) measured workflows during September 2025. Its 2.2-minute median duration and 72-minute median recovery across branches concern entire workflows. They cannot set Arc’s test-speed target or measure active debugging time. Measure diagnosis and execution separately here.

## What deterministic means for our evaluations

A deterministic assertion should return the same verdict for the same relevant inputs. Reproducing the execution also requires controlling its dependencies, as the [Bazel test specification](https://bazel.build/reference/test-encyclopedia) explains. Even perfect repeatability cannot establish that the assertion checks the right thing.

| Question | Cheapest credible check in Arc | What remains unknown |
| --- | --- | --- |
| Does replay dispatch the same work twice? | Use [the faux provider](../../../test/faux.ts) and [configured evaluation test](../../../test/configured-eval.test.ts). Submit the same authorized slot again and assert that the consumer request count stays at two. | What a live model would choose, and any external effects outside the recorded boundary. |
| Did the grading rule change? | Read a saved [submission](../../../keys/evaluationRun/meaning.md), apply [score](../../../keys/score/source.py) offline and compare field verdicts, reference revision and scorer fingerprint. | A changed reference and changed grader together confound the explanation. Hold one fixed. |
| Does the guide help a model? | Use [scheduled conditions and independent repeats](../configure.md), track failed and missing slots, compare like tasks and report uncertainty. | A repeatable field scorer does not make model behavior deterministic. A retry selected because of failure cannot substitute for a planned trial. |

The [OpenAI SDK’s scripted interactions](https://openai.github.io/openai-agents-python/testing/) and [Anthropic’s distinctions among trials, transcripts and outcome graders](https://www.anthropic.com/research/demystifying-evals-for-ai-agents) support separating these questions. For Arc, assert durable effects first. Only assert an exact sequence of calls when the sequence is itself part of the contract.

## What happened in this repository

During review, Node 22.22.3 reported 79/80 passing in 11.2 seconds. The [cross-client test](../../../test/round2.test.ts) failed when the CLI tried to resume an operation. [ask.ts](../../../src/core/ask.ts) imported an unavailable export from [runners.ts](../../../src/core/runners.ts). A focused invocation of another test file hit the same import error. The import changed in the working tree and the next full run passed 80/80 in 11.2 seconds. We lack a frozen first tree. Treat this as a changed-source observation. We cannot attribute recovery or diagnose a flaky test.

### Check 1 · Compare reporters on the same invocation

I ran this isolated fixture on Node 22.22.3. The nonzero exit is intentional. Both reporters consume the same run, removing source drift between observations.

```sh
(
  cd "$(mktemp -d)" || exit 1
  echo "export const present = 1" > lib.mjs
  echo 'import { absent } from "./lib.mjs"' > import.test.mjs
  cat > cases.test.mjs <<'JS'
import test from 'node:test'
import assert from 'node:assert/strict'
test('pass',()=>{})
test('assert',()=>assert.equal(1,2))
test.skip('skip',()=>{})
test.todo('todo')
JS
  node --test --test-reporter=tap --test-reporter-destination=out.tap \
    --test-reporter=junit --test-reporter-destination=out.xml '*.test.mjs'
  echo "exit $? in $PWD"
  grep -nE 'absent|test failed|skipped|todo|1 !== 2' out.tap out.xml
)
```

Both recorded one pass, two failures, one skip and one todo. Both exposed the assertion mismatch. TAP named the missing export. XML recorded the failed file with a generic failure and exit code. The file never loaded, so the number of cases inside it is unknown from the reports. **Two bodies executed, one file failed to load, two declared cases did not run.** Preserve a diagnostic excerpt from the same execution. This experiment tests one version of Node’s XML reporter, not every producer of JUnit XML.

### Check 2 · Try those meanings in the existing key

I exercised [selection and summary](../../../keys/experiment/source.py) directly with synthetic records. This tests the aggregation functions, bypassing ingestion, the UI and the public ask path. There is no claim that the current desk accepts Node reports.

| Baseline | Candidate records | Selected by mixed? | Candidate totals under all |
| --- | --- | --- | --- |
| Pass | Fail | No | 1 attempted, 1 failed |
| Pass | Fail then pass | Yes | 2 attempted, 1 failed |
| Pass | Error then pass | Yes | 2 attempted, 1 failed including 1 error |
| Pass | Skipped and todo | No | 2 attempted, 0 correct, 0 failed |

The key tests for both a miss and a success **inside one condition**. A baseline pass and candidate failure alone will never satisfy that filter. An error can count as a miss. A raw skip or todo falls through the exclusion list in `attempted`. Those rules were written for scheduled evaluations. An adapter must preserve the original status and avoid treating a skipped test as executed. The existing error total overlaps the failure total.

<details>
<summary>Reproduce the aggregation check from the repository root</summary>

```python
from runpy import run_path

select = run_path("keys/experiment/source.py")["selection"]
result = dict(arc="x", title="x", snapshot="x", models=[])
for candidate in ("fail", "fail pass", "error pass", "skipped todo"):
    slots = {}
    for name, sequence in [("base", "pass"), ("change", candidate)]:
        slots[name] = {}
        for i, status in enumerate(sequence.split(), 1):
            correct = {"pass": True, "fail": False}.get(status)
            record = dict(status=status, correct=correct, error=None)
            slots[name][i] = dict(id=name + str(i), record=record)
    tasks = dict(t=dict(slots=slots, prompt="x"))
    for scope in ("mixed", "all"):
        options = dict(measures=["scheduled", "attempted", "correct", "failed", "errors"])
        report = select(result, list(slots), tasks, False, options, "", scope)
        print(candidate, scope, report["tasks"], report["rows"][-1:])
```

</details>

## What to try first

1. **Capture one run without changing how it runs.** Keep the native exit status, selection, runner version, runtime, source and lockfile identity, working directory and relevant fixture, clock, seed or worker settings when available. Detect source drift. Missing provenance stays unknown. Keep raw evidence in its backing, redact secrets and expose the shortest useful diagnostic. Reading a report must never execute an embedded command.
2. **Prove the counts.** Show the five-result fixture accurately. Separate a file-load error from an assertion failure. Keep native results distinct from executed test bodies. Never infer the planned count from a partial report. Preserve each failure even when a retry passes.
3. **Then compare two runs.** Match project, file, nested case and parameters. Flag duplicate identities and changes in tests or fixtures. Distinguish new, persistent, resolved and uncomparable failures. Show a focused rerun command and the original selection. Returning a saved run is not another execution.
4. **Test whether this beats the existing workflow.** Give a person and an agent matched, unseen incidents in the native terminal or CI view and in the desk. Alternate which surface comes first. Include a changed revision, an unchanged retry, a failed import, a skipped check and a renamed case. Record correct decisions, time to first useful diagnostic, successful reproduction and bytes returned to the agent. Reject any design that turns missing work into a pass. If the desk adds no accuracy or speed, stop before building a larger dashboard.

### Fit with Arc

- **Backend** — adapt one existing report in [evidence](../../../src/evidence/) and calculate comparable counts once in [desk](../../../src/desk/). Keep setup failures at their actual scope. Group near the backing and page individual records.
- **Agent and CLI** — try [experiment](../../../keys/experiment/meaning.md) for a selection grouped by task, condition and status. Open [observation](../../../keys/observation/meaning.md) with its snapshot for the first failure and ordered retry evidence. Keep planned repeats independent of retries. A new type or execution verb has no demonstrated need.
- **Desk** — lead with the failed step, execution scope and first actionable diagnostic. Show the baseline only when identified. Keep CI’s merge policy separate. Test that the same snapshot and case yield the same evidence on every surface.

This is a research proposal. No importer, gate, new key or UI has been installed.
