# Round 2 · Understand it, run it, test the desk itself

Give the prompt below to a fresh coordinator. This round ends with an independent evaluation of the **implementation of the Eval Desk**. The later research campaign on minimum context and maximum knowledge remains separate.

## Coordinator prompt

> Lead Round 2 of the Eval Desk in arc-object. Read AGENTS.md, docs/eval-desk/round-2/README.md and its five linked briefs. Inspect the running desk and the latest dated handoff. Use fresh agents for the work below, with independent reviewers who have never seen the implementation conversation. Own integration, run the checks yourself and keep going through the independent evaluation and a repair and retest cycle. The current UI passed automated tests and its owner still couldn't understand it. Treat comprehension as a release criterion. Build a small reusable interface and a durable local execution path, connected through Arc. Finish with a working desk, an honest assessment, and a short plain-English account of what a person can do, what failed and what remains unknown. Use offline providers only for evaluation. No paid campaign.

## Dispatch in this order

| Brief | Fresh owner | Deliverable |
|---|---|---|
| [08 · Understand the desk](08-experience.md) | Product and UI engineer | Working question-first journey, including execution states |
| [09 · Compose the views](09-composition.md) | Arc and interface engineer | Shared data contract, reusable views and parity tests |
| [10 · Run one experiment](10-execution.md) | Execution engineer | Durable local run, rescore, interruption and recovery |
| [11 · Test the implementation](11-evaluate.md) | Independent evaluation lead | Frozen checks, blind first-use study and independent correctness report |
| [12 · Evaluate the evaluation](12-review.md) | Independent reviewer | Challenge the checks, preserve the evidence, decide what passed |

1. **Before edits**, give 11 a clean baseline using [operate.md](../operate.md). Capture behavior, a cold-user session and a versioned local copy of the runnable baseline. Freeze the evaluation plan and private tasks before any candidate results. Do not use the original checkout for destructive replay. The owner has already reported confusion. Preserve that observation even if a simulated reader succeeds.
2. **In parallel**, 08 sketches the smallest complete journey, 09 defines how its parts get their data and 10 defines run states. Agree on one example of a historical result and one interrupted local run. Decide file ownership before implementation. 08 owns layout, words, navigation and browser journeys. 09 owns shared components, Arc representations and cross-surface fixtures. 10 owns the ledger, worker and offline fixtures. Coordinator owns shared entry points, declarations, integration and handoffs unless assigned explicitly. Use [flow](../../FLOW-TASKS.md) for isolated tasks. Do not give two workers the same path.
3. **Integrate twice.** First walk the redesigned historical desk from a clean browser. Then start a local run, interrupt it, recover in another client and investigate it beside the historical experiment. Keep the existing source verification, negative tests and generic Arc browser. Update test selectors where needed and document any changed assertion. Run npm test, reconciliation, desk, browser and audit checks in [operate.md](../operate.md) plus new checks.
4. **Freeze the candidate.** Give 11 and 12 clean inputs. Log defects before repairs. Fix meaningful failures and repeat affected checks with fresh participants or unseen tasks. Preserve the first result. If a human or suitable independent environment is unavailable, complete the automated work and label the remaining evidence gap.
5. **Hand back** a launch command for a clean dedicated home, screenshots before and after at desktop and phone widths, reproducible test commands, the evaluation records inside the desk, independent verdict and known limitations. Append a dated entry to [HANDOFF.md](../HANDOFF.md). Include a short paste-ready assignment for the next unblocked step.

## Boundaries

Existing evidence stays available. Preserve C0, E0, the private author packet and the original audit. Give this evaluation its own version and isolated storage. No need to ingest more historical corpora. No external evaluation spend is authorized. The proposed $6.21 is a separate future decision. Use the existing [binding](../binding.md) and [run requirements](../05-runs.md). A new framework, new runner or generic page builder needs a demonstrated gap. Prefer the smallest working implementation.
