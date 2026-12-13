# How Lauren Tan engineers with agents

12 December 2026 · [@poteto](https://x.com/poteto) · [The tools](#what-tan-actually-put-in-her-tools) · [The team](#how-the-work-moves-between-agents) · [A first experiment](#a-first-experiment-for-arc-object) · [Reading list](#reading-list-and-evidence)

**The most revealing thing Tan built for a coding agent was a way to operate Cursor itself.** She was diagnosing a memory problem in Cursor’s Agents Window. The app sometimes crashed before she could finish a trace. Agents offered plausible explanations. She still had to run the experiment for each one. So she gave them a way to launch a build, drive the interface, throttle it, capture a profile and repeat the same workload after a change. That investment paid off again every time a different agent needed to diagnose a different problem. [Her account in *Loops You Can Trust*](https://x.com/poteto/status/2069824386283319343)

My read of her work is that she moves two kinds of knowledge out of the human’s head. **What good looks like** becomes a path a user can take, a measurement or an example. **What must never happen** becomes a constraint in the code or a check that stops the work. The human still chooses the goal and decides whether the evidence measures the right thing. This explains both why she published dozens of agent skills and why she now asks people to try deleting them. [Verification](https://x.com/poteto/status/2109436202554372476) · [Where to invest effort](https://x.com/poteto/status/2111133080526495985) · [Testing the value of instructions](https://x.com/poteto/status/2128595523787431957)

## How her position changed

| Period | What she was trying to solve | What changed in her practice |
|---|---|---|
| [October 2025](https://x.com/poteto/status/1984403065571848511) to [January 2026](https://x.com/poteto/status/2014257661035094246) | Agents copy the patterns they encounter, including workarounds. | Give the agent a good example and the relevant constraints up front. Keep broad searches in separate contexts. She called this *deepcoding*. |
| [May](https://x.com/poteto/status/2058975157503570132) to [June](https://x.com/poteto/status/2069824386283319343) | A better prompt still left a human reproducing and reviewing every issue. | Teach the agent to run the real product. Let each stage stop. Reuse what works across future tasks. |
| [July](https://x.com/poteto/status/2082874054483255805) to [September](https://x.com/poteto/status/2097732320606507506) | Agents rediscovered the product and made expensive design guesses. | Maintain a map of user journeys. Work backwards from the caller. Compare designs by trying them. |
| [October](https://x.com/poteto/status/2109699980248408574) to [November](https://x.com/poteto/status/2118416074601545968) | A fix can work and still teach the next agent a bad pattern. | Change the API, types, module boundaries and checks. Use runtime evidence and selected formal models to find what those miss. |
| [December](https://x.com/poteto/status/2130046873268334977) | The rules and orchestration themselves can become overhead. | Measure the marginal value of instructions. Put repeatable checks in code the team owns. She now treats even [language choice](https://x.com/poteto/status/2130810986537885779) as part of the agent’s environment. |

One reversal is especially revealing. In January she liked the [Factorio analogy](https://x.com/poteto/status/2014823103239749881). By December she [objected to centralized software factories](https://x.com/poteto/status/2129382835240710394) and [replaced the slogan with seven groups of techniques](https://x.com/poteto/status/2130046873268334977). She still automates extensively. Her objection is to prescribing one production process across teams whose products fail in different ways.

## Start with the hardest thing to verify

Before asking how much code an agent can write, choose a recent change you had to check by hand. What did you do that the agent could not do? In Tan’s [first pstack guide](https://x.com/poteto/status/2094457600259842065), answering that question produces three concrete things.

1. **A repeatable starting state.** Specify the build, data, test identity and reset path. Give simultaneous runs separate state. Tan first isolated checkouts, ports and browser profiles, then [moved to dedicated cloud machines](https://x.com/poteto/status/2087977008253071816). A second checkout alone cannot separate two agents driving the same desktop.
2. **A small way to control the product.** Put repeatable operations in scripts with composable commands, machine-readable results, useful errors and a dry run for destructive actions. A skill explains which command to use and how to interpret the result. The next agent needn’t reconstruct the debugger.
3. **A map from user goals to checks.** Start with a small index and open only the relevant journey. In her [published transcript example](https://github.com/poteto/verification-skill-example/blob/main/.cursor/skills/verify-atlas/references/features/transcript.md), a worker starts a streaming reply, switches threads, comes back and checks that the stream resumes without duplicating the user’s turn. The map captures a failure that “open a chat and see a reply” would miss. She [schedules maintenance](https://x.com/poteto/status/2082874054483255805) because navigation and behavior change.

This is a useful division of memory. The code defines current behavior. History can explain why it exists. The feature map provides a cheap route back to an observation. A stale map should lead to a failed check and a repair. Treating it as authoritative would let the test agree with yesterday’s product. [Tan on code as memory](https://x.com/poteto/status/2109699980248408574) · [How she investigates decisions](https://x.com/poteto/status/2097732320606507506)

### The case where passing checks misled her

In a [migration from SCSS to StyleX](https://x.com/poteto/status/2069824386283319343), Tan reports that the team compared computed styles and achieved visual parity in the states they had captured. Using the product still exposed stacking problems, CSS specificity conflicts and consumers elsewhere that depended on global classes. The original pull request approached 400,000 lines, much of it generated evidence. Finding the missing case at that point was expensive.

She changed the **unit of work**. The automation selected one low-risk leaf component, searched for external users of its classes, checked interactions across themes and states, and paired the images for another agent to inspect. A failed build or comparison ended the attempt. The important new check happened *before* migration, when the agent decided whether the component could safely be handled in isolation.

**My takeaway.** When the check misses a bug, investigate what it could never have observed. More screenshots of the same isolated component cannot tell you who else reads its class name. A dependency search answers a different question.

## How she plans and prompts

**Separate the outcome from the current procedure.** In [her automation guide](https://x.com/poteto/status/2123159537016533493), a booking is complete when the right appointment exists and the customer has confirmation. Sending an email is one step. She asks which record wins if sources disagree, what to remember while waiting, how to avoid doing the same job twice, and where later feedback will appear. She often dictates the messy version, has the agent [restate the goal](https://x.com/poteto/status/2104744961904394699), then corrects misunderstandings before a long run. In a thread with enough shared context, [her actual prompt can be two words](https://x.com/poteto/status/2097732320606507506).

**Spend vocabulary where it changes the result.** She [writes to clarify her own thinking](https://x.com/poteto/status/2109885001584292091), [learns precise domain terms](https://x.com/poteto/status/2128224903812006072) and uses [reframing](https://x.com/poteto/status/2125029185379008573) when she recognizes a problem but cannot name it. “The app is slow” could mean delayed acknowledgement, a long wait for completion or missed frames during work. Each needs a different measurement. That last example is mine.

**Make the design tangible.** Her [planning guide](https://x.com/poteto/status/2097732320606507506) describes writing a tutorial for Dune, the team’s desktop framework, before settling the implementation. Sketch the call sites, types and failure cases. Try alternatives against actual users of the API. If multiple callers need the same workaround or unsafe cast, reconsider the boundary. A planning document is useful once the big technical uncertainties have evidence behind them.

**Ask for ambitious searches with strict answers.** Read the [stretch prompts](https://x.com/poteto/status/2126754224843473374) alongside her [December game prompts](https://x.com/poteto/status/2131783153215766591). The portable idea is to ask for competing implementations, reproducible failure seeds, invariants and counterexamples. The huge simulation counts in the post are suggested prompts. They are not reported experiments. A useful answer to an ambitious target can be a measured limit and an explanation of why it held.

**Give the agent room to challenge you.** She pairs [questioning the premise with testing observable behavior](https://x.com/poteto/status/2097380152703615396). She also asks the agent to [name which principle actually changed a decision](https://x.com/poteto/status/2110496830429839869). A useful reply might say that reproducing the failure on the previous version ruled out a suspected regression. A list of principles without a changed decision tells the reviewer little.

## Where she puts engineering effort

Tan’s [October inverse pyramid](https://x.com/poteto/status/2111133080526495985) ranks the work by where she wants to spend effort. Her [December checklist](https://x.com/poteto/status/2130046873268334977) makes the middle much more concrete. Here is how I would choose among those techniques.

| When the problem is… | First place to intervene | How to tell it worked |
|---|---|---|
| Callers can construct contradictory states | Redesign types and ownership. Remove the old path once migrated. | A previously legal bad call no longer compiles or has no route through the API. |
| The same shortcut spreads across files | Enforce an import boundary or add a lint with an actionable error. Use a syntax-aware transformation for mass changes. | The old pattern fails immediately. A normal caller has an easier valid alternative. |
| Behavior changes during a rewrite | Capture representative outputs and compare both implementations. Include generated inputs and deliberately broken cases. | The comparison detects a known regression. Keep the smallest failing input. |
| Ordering or concurrency produces rare failures | Model the transitions and safety properties. Replay counterexamples in the implementation. | A trace explains the fault, or exposes a mismatch between model and program. |
| The risk depends on the live workload | Instrument outcomes, replay traffic where appropriate, and stage a release with observable rollback criteria. | The measured experience improves without an offsetting failure elsewhere. |
| Success still depends on taste or interpretation | Use a short example or rule, evaluate it, then reserve human attention for disputed choices. | Fresh attempts improve on the intended dimension without creating new failures. |

### Three examples that make the hierarchy concrete

- **Dune.** In [her AI Engineer talk at 5:00](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=300s), Tan describes keeping React effects behind framework APIs and enforcing a boundary between Electron’s main process and renderer. Product code gets fewer ways to make the same mistake. She [later credited Dune’s reuse](https://x.com/poteto/status/2127474814063645003) in a team rewrite, with other engineers joining to reach parity and polish.
- **tibo.dog.** In [her game development notes](https://x.com/poteto/status/2117043478140276847), a filename ending in `.hot.ts` marks code executed every frame or tick. Lint rejects common allocating constructs there. The build also enforces a download budget. Deterministic replay checks scores, while headless play estimates survival at different difficulties. These answer four different questions. A lint pass alone says nothing about whether the game feels fair.
- **Story mode.** She [used statecharts to inspect the game’s flow](https://x.com/poteto/status/2118416074601545968). A chart can expose a missing transition to a human. A model checker can find a path that violates a specified property. Running that path in the product tests whether the model applies. She explicitly warns that a proof can establish the wrong requirement perfectly.

Two apparent contradictions matter in practice. She advocates [pruning comments](https://x.com/poteto/status/2110149626133438732) yet makes exceptions for information such as a browser quirk. And she went from [small, provable fixes](https://x.com/poteto/status/2069824386283319343) to [warning against reflexively minimizing a diff](https://x.com/poteto/status/2121646643124809848). My rule is to keep the claim small enough to verify while fixing the cause at the layer that owns it. A five-line workaround copied into ten callers can cost more than a change to one interface.

## What Tan actually put in her tools

Tan describes [pstack](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/README.md) as the skills she uses in her own work. The examples below describe what its [4 December revision (UTC)](https://github.com/cursor/plugins/commit/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb) asks agents to do. A written instruction tells us her intent. It takes a separate experiment to tell whether an agent follows it and whether the result improves.

The [entry point](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/README.md) is small. `/setup-pstack` selects models and a reasoning budget. `/poteto-mode` chooses among 22 playbooks for the job at hand and loads supporting skills as needed. A playbook orders the steps. A skill supplies a specific capability. A principle supplies a decision rule such as checking that a benchmark did the intended work. [Tan’s short guide](https://x.com/poteto/status/2110757066709356851) explains the entry point. She also [recommends starting without a plugin](https://x.com/poteto/status/2065261102888575028) to see which failures actually recur.

### The history includes deletions

- **March 2026.** In [Noodle](https://github.com/poteto/noodle/blob/main/CHANGELOG.md), a scheduler reads a snapshot of the project and interprets scheduling conditions written in ordinary language. It proposes orders. A Go process starts sessions in isolated worktrees. [The setup guide](https://github.com/poteto/noodle/blob/main/INSTALL.md) shows how to add review or reflection as another stage. The project’s own [working instructions](https://github.com/poteto/noodle/blob/main/CLAUDE.md) use linked notes for cross-session memory. A [Go test](https://github.com/poteto/noodle/blob/main/fixtures_immutability_test.go) illustrates what a stronger guarantee looks like. It hashes fixture files before and after running the suites and fails if the tests changed their own reference data.
- **May 23.** The [first pstack commit](https://github.com/cursor/plugins/commit/24bd6eb895d63a6e76fabfea2cb344384d177d79) packaged Tan’s way of working as a Cursor plugin. One entry point chose among specialized procedures, including competing designs, adversarial review and reflection.
- **October 27 to November 16.** Tan [deleted the orchestration scripts](https://github.com/cursor/plugins/commit/c742dd61706fbacc1b95f1a20b7b988cf096ce6c) in favor of capabilities already in the agent environment. Then she [removed the dedicated orchestration playbook](https://github.com/cursor/plugins/commit/2f87c854fe3e2fcda44ca86b46ede35aad3c46b7), replaced a multi-agent reflection process with one reader and added a small [worker brief](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/worker.md) because delegates could miss rules loaded by the original slash command.

**My reading.** Two questions explain these changes. What can the underlying environment already do reliably? What essential context disappears when work crosses from one agent to another? The first question justifies removing machinery. The second justifies adding a little back.

### Before implementation, identify the question

[`/reframe`](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/reframe/SKILL.md) asks which different technical problems the same description could mean and what observation would distinguish them. It borrows vocabulary from adjacent fields and points out where each analogy breaks. [`/sharpen`](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/sharpen/SKILL.md) keeps the scope fixed while improving the method, raw inputs and independent check. [`/how`](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/how/SKILL.md) follows the current implementation. [`/why`](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/why/SKILL.md) follows decisions through changes and discussion. Code can show that a threshold is 50. A design discussion might establish why anyone picked 50.

For work that spans sessions, Tan [uses `/recall` and `/teach`](https://x.com/poteto/status/2097732320606507506) to recover earlier investigations and explain the subsystem back to her. Ask the agent to distinguish what the code establishes from what a prior discussion suggests. An old chat can point to a decision that has since been reversed.

For a feature, [`/architect`](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/architect/SKILL.md) sketches two designs and prefers clear ownership of state and fewer things callers must know. The [feature playbook](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/feature.md) makes the agent identify prerequisites and shared writes before dividing the work. A single owner can keep a tightly coupled change together.

### Three reasons to use more than one agent

| Question | Method | How results combine |
|---|---|---|
| Did we cover all the cases? | [Swarm](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/swarm/SKILL.md) assigns slices and separate outputs. It can also run a race with a selection rule declared up front. | For coverage, a missing slice remains a gap. For measurements, workers return the revision and method so the coordinator can reject incomparable results. |
| Which design should we build? | [Arena](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/arena/SKILL.md) gives several candidates the same task, withholds the grading criteria and seeks a second judgment from another vendor. | Choose one coherent base, borrow specific improvements and verify the combined result. Radical divergence is a reason to revisit the brief. |
| What breaks this design? | [Interrogate](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/interrogate/SKILL.md) asks reviewers to produce executable counterexamples. The coordinator reruns each one. | Keep every distinct failure that breaks the stated intent. One reproducible failure outweighs any number of reviewers who missed it. |

### What counts as evidence depends on the claim

| Claim | Check in pstack |
|---|---|
| “I fixed the bug.” | [Reproduce it where it occurs](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/bug-fix.md), instrument the competing explanations and repeat the same reproduction after the change. Write a failing regression test first when a cheap local test can capture the bug. Remove code motivated by disproved hypotheses. |
| “The rewrite behaves identically.” | [Capture behavior before editing](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/refactoring.md) and replay it. If the promise is [pixel parity](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/visual-parity.md), freeze screenshots and the comparison tool before migration. |
| “It’s faster.” | [Verify the work happened](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/benchmark-checklist/SKILL.md). Find the bottleneck, count completed work and errors, then [freeze a benchmark](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/hillclimb.md) that distinguishes easy cases from the reported workload. Try one change at a time. Record discarded attempts too. |
| “This sequence is impossible.” | [Statechart](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/statechart/SKILL.md) checks a TLA+ model and gives shortest paths to violations. Replay each path against the implementation. A discrepancy calls for checking both the model and the program. Its Lean 4 mode also exposes proof gaps and extra assumptions. Neither establishes that the specification captures the user’s intent. |
| “It’s ready to ship.” | [An independent verifier](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/shipping.md) exercises the change against its parent. Check that the verified patch still matches what will land. A dependent change waits behind an unverified predecessor. [Autopilot-stack](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/autopilot-stack.md) stops at handoff while [Autopilot-full](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/autopilot-full.md) can merge within the authorized queue. |

### Leave a decision trail and a short handoff

The [autonomous run](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/autonomous-run.md) starts with an observable stopping condition. [Figure it out](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/figure-it-out/SKILL.md) covers work without a suitable existing procedure. It puts the riskiest uncertainty first and treats a broken check as a separate change. [Show me your work](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/show-me-your-work/SKILL.md) keeps a decision log with pointers to evidence, including reversals. Another model compares the log with the transcript. [Ketchup](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/ketchup/SKILL.md) gives the returning person a shorter account of what changed and which decisions still need them.

For work left running overnight, the same [autonomous playbook](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/autonomous-run.md) watches for an event where possible, checks the target after each step and discards unsuccessful changes. If progress stalls, it asks for a different approach without relaxing the target. I would also set explicit time, cost and authority limits. A target alone cannot tell you when another attempt costs more than the gain.

### Make the instructions themselves earn their place

[Automate me](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/automate-me/SKILL.md) checks repeated preferences across time periods in the active workspace, then asks the person what the record missed. [Reflect](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/reflect/SKILL.md) reviews a single session for lessons likely to matter six months later. It proposes edits for approval and routes enforceable changes to an engineering backlog.

In the [December interview at 25:00](https://www.youtube.com/watch?v=wyM8cSv85hk&t=1500s), Tan distinguishes convenient saved prompts from frequently invoked skills. A personal preference may be easy to judge by inspection. An instruction present on every job deserves stronger evidence, especially as models change.

The [December no-prose procedure](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/no-prose/SKILL.md) goes further.

1. Classify individual claims. Remove restatements. Convert enforceable claims into checks and demonstrate that a real violation fails. Keep operational safeguards until their replacements work.
2. Compare full instructions, domain guidance alone and minimal root instructions on one or two real tasks. Run three isolated attempts per condition. Decide in advance what improvement warrants keeping the extra text.
3. Inspect transcripts for what was actually read and for leakage between conditions. Grade anonymized artifacts with executable checks first. The [evaluation playbook](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/poteto-mode/playbooks/eval.md) adds an unrelated task to catch unwanted triggering, reverses presentation order to catch biased judges and keeps failed or noncompliant runs in the overall totals.

**Limit.** Three repeats on two tasks can reveal an obvious failure cheaply. They give little evidence about rare failures or transfer to a different workload. This is a useful screening experiment. A consequential decision deserves fresh tasks and enough repeats to distinguish an effect from noise.

## How the work moves between agents

Tan describes two loops in her [conversation with Matt Pocock, 34:52](https://www.youtube.com/watch?v=MN9dGgmLyso&t=2092s). The **inner loop** works on the assignment it received. The **outer loop** notices when the assignment should change. A coding agent can spend hours solving yesterday’s request perfectly while a customer clarifies the problem elsewhere. A coordinator with access to the relevant feedback can update the brief, combine related reports or stop the work.

That distinction explains why she [recommends a small number of well-equipped persistent bots](https://x.com/poteto/status/2116576229319233596) while also [running many temporary workers](https://x.com/poteto/status/2087977008253071816). Persistent roles retain responsibility for an outcome. Workers get a bounded problem, their own environment and a way to return evidence. Her [first pstack guide](https://x.com/poteto/status/2094457600259842065) explains why the coordinator delegates implementation. It stays available for new information and avoids filling its own conversation with build output.

### Follow one bug through the system

This sequence comes from Tan’s [May description of Benny](https://x.com/poteto/status/2058975157503570132) and the more specific [June account of the automation](https://x.com/poteto/status/2069824386283319343). The human intervention points are as revealing as the successful path.

| Stage | What moves forward | Why it might stop |
|---|---|---|
| Triage | The reporter’s version, attachments, intended behavior, prior reports and recent changes | The behavior was intended, a ticket exists, or the report needs clarification. |
| Reproduction | A cloud build reaching the reported state twice, with video or images and steps | The failure is intermittent or the wrong scenario was exercised. A person can correct the reproduction before a fix starts. |
| Investigation | Competing explanations tested against the running application | An open change already addresses it, the cause is unclear or the proposed change is too risky. |
| Fix | A regression check where feasible, a scoped change and the same journey before and after | The evidence fails to distinguish the two builds, or a neighboring behavior breaks. |
| Handoff | A draft pull request with inspectable artifacts. For a merged fix she also asks for a check on main. | The reviewed result fails to carry over to the integrated version. |

For a **release**, the unit changes. In [her October account](https://x.com/poteto/status/2107527180263829827), *sandcastle* solicits objections from contributors, monitors the build and dispatches a mix of directed testers and agents exploring freely. The *poteto* engineering bot coordinates work on high-priority findings. A newly introduced blocker and an old issue can go to different releases. Tan describes still making calls about severity and patch timing.

For **ongoing maintenance**, she wants someone watching the stream of changes for duplicated helpers, suppressions and workarounds. The [gardener role](https://x.com/poteto/status/2090546476464451907) became a recurring bot called [Samwise](https://x.com/poteto/status/2129302748898484386). [Tibot](https://x.com/poteto/status/2115205951649423585) filters public feedback while leaving writing to her. [Dr Eggbot](https://x.com/poteto/status/2123159763626430464) helps define new roles. She now [prefers events when they can trigger work directly](https://x.com/poteto/status/2127826975704088770). A periodic sweep still fits a question such as whether a feature map has drifted.

### What changed about review

In [May](https://x.com/poteto/status/2058975157503570132), she liked review across model families. In [September](https://x.com/poteto/status/2097732320606507506), she objected to debating abstract plans. By [November](https://x.com/poteto/status/2117437607940681849), she said adversarial code review usually consumed tokens on low-value objections. Yet the December version still includes [Interrogate](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/skills/interrogate/SKILL.md), and she describes [cross-family judging in December](https://www.youtube.com/watch?v=wyM8cSv85hk&t=1616s).

The distinction I find useful is **what the second agent can contribute**. A different implementation expands the set of options. A verifier can supply a failing run. A blinded judge can offer another reading of a subjective rubric. Three agents agreeing that code looks reasonable may all share the author’s mistaken assumption. None of those roles can decide whether the customer asked for the right thing.

Tan also describes [sampling changes closely](https://www.youtube.com/watch?v=MN9dGgmLyso&t=2974s) to find patterns across many agents and [trying features internally before deciding what to keep](https://www.youtube.com/watch?v=wyM8cSv85hk&t=2944s). My recommendation is to sample routine, recoverable changes and retain direct review for irreversible migrations, major ownership changes and choices where the acceptance criteria are contested.

## How much weight to give the numbers

| Reported observation | What it tells us |
|---|---|
| [2,500 production PRs in a month](https://x.com/poteto/status/2102050467505430555) | Tan’s September presentation described her own throughput. |
| [Roughly 11,000 PRs and 227 contributors](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=819s) | Her November talk described the Grok Bot team’s October volume, including occasional contributors. It is a different population from the first figure. |
| [About 0.5% reverted](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=861s) | She reports a low rate of one visible remedy. It misses fixes made in subsequent changes, defects users endure and work hidden behind flags. |
| [Under 20% for new features, by her estimate](https://www.youtube.com/watch?v=wyM8cSv85hk&t=930s) | Much of the activity went toward performance, reliability, bug fixes and polish. She also discusses removing features. |

She [defends volume as a useful signal alongside impact](https://x.com/poteto/status/2108290818746528017). The public evidence establishes how she thinks about throughput. It does not establish a causal productivity multiplier. Splitting one migration into daily PRs raises the count even if the migration takes the same time. It may still be a better process because mistakes are easier to locate and reverse.

**How I would measure a trial.** Take comparable user problems and follow each from report to verified resolution. Record elapsed time, human review minutes, compute cost including discarded attempts, reopenings and regressions after release. Report how many requests remained unresolved. Compare the same unit of delivered behavior across workflows. Retain the distribution, since one expensive escape can erase many small wins.

## A first experiment for arc-object

This section is my application of Tan’s methods. She has not evaluated this repository. The proposed experiment has not been run.

There is already a strong example here. The [SQLite runner](../../src/core/runners.ts) constructs a database containing the current arc’s rows and detaches the source before running the query. The [core tests](../../test/core.test.ts) exercise variants and unlisted keys. A caller needn’t remember a scoping convention. The environment supplies the scope. That is Tan’s first investment priority in working code.

**The question I would test next** is whether a longer explanation of evidence improves answers when data is missing. A successful lookup, a key that is listed but empty and a key the arc does not expose must lead to different claims. An answer can sound careful while silently treating all three as zero.

1. **Freeze a small disposable fixture.** Include a measured zero, an empty result and an unlisted key. Add a distractor arc with a tempting answer. Ask the same natural question in each case without naming keys. Include an unrelated question to detect unnecessary work.
2. **Vary one thing.** In otherwise identical sessions compare the existing key legend, the legend with one precise sentence about missing data, and the legend with a worked example. Keep the interface, access rules, backing, model and sampling settings fixed. Randomize the order. Three fresh attempts per condition per question make a first screen.
3. **Check what the agent actually saw.** Use the [evaluation run views](../../keys/evaluationRun/meaning.md) to inspect requests, tool actions, prepared payloads where recorded and the submitted answer. Follow inner asks to [receipts](../../keys/receipt/meaning.md). A receipt establishes that an ask ran. Because a script controls what comes back, it cannot by itself establish that the answer reached the model.
4. **Score before reading explanations.** Give credit only for a supported answer with the right scope or an accurate statement of what remains unknown. Count a fabricated zero separately. Keep every scheduled slot visible using [experiment selection](../../keys/experiment/meaning.md). Report completion, errors, tokens and time alongside correctness.
5. **Decide in advance.** Reject wording that introduces a new false claim on a previously correct case. If a longer version eliminates a recurring error, retest on fresh tasks before adopting it. If they tie, keep the shorter version. If every version fails, inspect what the representation exposes before writing more instructions.

This reuses the existing evidence model. The experiment needs no new arc type, key, UI or orchestration service. The result that would change my recommendation is a repeatable gain from extra prose on unfamiliar cases without harm on the control.

## Three prompts worth adapting

These are my formulations based on the linked work. Each asks for a decision the recipient can verify.

**For a vague performance report** · [Planning](https://x.com/poteto/status/2097732320606507506) and [measurement](https://x.com/poteto/status/2094457600259842065)

> Identify two different delays the user could be describing. Give me a measurement that separates them. Reproduce the slower path, record the baseline and try one change. Replay the same workload. Report completed work, errors and the slow cases as well as the median. If the symptom never appears, show what you tried and stop before editing.

**For a risky migration** · [StyleX](https://x.com/poteto/status/2069824386283319343) and [root causes](https://x.com/poteto/status/2121646643124809848)

> Choose one leaf component. Before moving it, find who depends on its existing behavior from outside the component. Capture normal and awkward states. Write a repeatable transformation and a separate comparison. Show that the comparison catches a deliberate mismatch. Stop after one component and tell me which assumptions prevent repeating this safely.

**For repeated corrections** · [Correct](https://x.com/poteto/status/2106542593656111276) and [instruction evaluation](https://x.com/poteto/status/2128595523787431957)

> Find three cases where I had to give the same correction. Identify the earliest point at which the mistake could have been prevented. Show one failing example and one legitimate exception. Propose a change to the interface or a check. If only judgment can resolve it, propose the shortest useful instruction and a blinded test that could justify removing it.

## Reading list and evidence

The most useful starting points are [*Loops You Can Trust*](https://x.com/poteto/status/2069824386283319343) for the failures, [the pstack guide](https://github.com/cursor/plugins/blob/aa9d1dfec8a1e0a24e6cd71fb4f85d8ce66e75cb/pstack/docs/guide/README.md) for the procedures, and [the December checklist](https://x.com/poteto/status/2130046873268334977) for her later priorities. Read the [AI Engineer talk](https://www.youtube.com/watch?v=O_zcc6Xl12g) alongside the [Latent Space interview and transcript](https://latent.space/p/deep_dive_on_grok_bot_1_0_lauren_tan_matt_palmer_spacexsi/) for the limits of the headline numbers.

| Her long-form X writing, 2026 | Why read it |
|---|---|
| 22 January · [deepcoding](https://x.com/poteto/status/2014257661035094246) | How retrieval can introduce the very pattern you wanted to avoid. |
| 23 January · [Coding is Dead, Long Live Engineering](https://x.com/poteto/status/2014823103239749881) | Her early argument for turning experience into an agent environment. |
| 25 May · [How I Use Cursor](https://x.com/poteto/status/2058975157503570132) | How pstack and Benny began, including her early enthusiasm for multi-model review. |
| 24 June · [Loops You Can Trust](https://x.com/poteto/status/2069824386283319343) | How she adapted Andy Grove’s management ideas to verification and maintenance. |
| 31 August · [The Complete Guide to pstack, part 1](https://x.com/poteto/status/2094457600259842065) | Building product controls and a feature map. |
| 9 September · [The Complete Guide to pstack, part 2](https://x.com/poteto/status/2097732320606507506) | Research, history, design alternatives and planning through code. |
| 25 September · [Coding is dead, long live Coding](https://x.com/poteto/status/2103571281014861957) | Her view of craft and who gets to make software. |
| 18 November · [Automate Anything with Grok Bot](https://x.com/poteto/status/2123159537016533493) | Goals, tacit judgment, feedback and triggers beyond software. |

**Scope and provenance.** I read these eight articles and selected public posts through 12 December 2026, using publicly available X pages and post text retrieved by status ID through [FxTwitter](https://github.com/FixTweet/FxTwitter). The [independent source ledger](https://poteto.fyi/en/sources/) and [XOutlier](https://xoutlier.com/u/poteto) helped locate posts. I used the [interview index](https://poteto.fyi/en/interviews/) for talk excerpts and timestamps and checked the [publisher’s captions](https://rss.beehiiv.com/podcasts/transcriptions/01a23f49-35b8-7e4b-966e-e7154afe9eb1.vtt) for Latent Space. The code links pin pstack to the revision reviewed. This is a study of public material, with no access to private production data or a complete archive of replies and deleted posts.
