# Coordinator handoff

## 2026-12-12 · Ready for implementation

Start at [the dispatch table](README.md). Implementation has not begun under these briefs. No campaign budget was established here.

| Gate | Owner | Input versions | Evidence and commands | Status |
|---|---|---|---|---|
| Evidence and gaps | Unassigned | Historical spike | 01 | Ready |
| Shared binding | Unassigned | Current CLI, UI and Arc | 02 | Ready |
| Blind design | Unassigned | Research question | 06 design only | Ready |
| First desk and UI | Unassigned | Frozen corpus and binding | 03, 04 | Waiting |
| Replay | Unassigned | Bound historical slice | 05 | Waiting |
| Comparison and review | Unassigned | Frozen plan, desks and scorer | 06, 07 | Waiting |

Append a dated entry at each handoff. Include scope, changed paths, reproducible commands, versions or hashes, observed outcomes, contrary evidence, unknowns, spend against cap and next unblocked assignment. Link to local evidence by stable id once available. Keep blind material separate.

## 2026-12-12 · Intake and archive check

Coordinator Codex preserved the supplied working tree as baseline 5908f5a
(38 offline tests passed, tsc already missing proper-lockfile types).
Independent flow tasks desk01, desk02 and desk06 started there. No paid
dispatch, budget $0. No changes to provider wiring.

Coordinator scope in desk-trace is src/desk/trace.py and test/trace.test.ts.
Run `node --test test/trace.test.ts`. C0 includes the log and task definitions
pinned in spike.py. The additional archive commitment in trace.py hashes
binary SHA-256 digests in log order, conversation then receipt database per
cell, under results/storage-step4. No nonempty WALs. The 360 submission ids,
turn counts, input usage and receipt counts match. This archive was moved
after Step 4. Reused live storage filenames alone cannot prove a join.

For spike-91-153a583cab563a3e, Pi entry 11 includes both textSize and SQL
source. Entry 12 answers 35555. All 18 P/adapt deliveries include source,
contradicting RESULTS.md line 18. No raw provider request, frozen model
revision or retry ledger established. The projection withholds private
thoughts, unrelated tools and notes. Loss of any archive file prevents
authenticating the set, while run log inspection remains possible.
Next gate is the author packet after the evidence and binding agree.

## 2026-12-12 · Evidence, binding and E0

- Evidence engineer desk01 → 7fe7480. [Inventory and reproduction](inventory.md).
  `node src/evidence/reconcile.ts` verified the reviewed historical scorer
  against the 360 exact scheduled ids. 344 correct, 0 run errors, 30 ask
  errors. Twenty-six attempts had at least one ask error. The 84 loop ids
  and 15 pilot ids overlap the main file. No pooling.
- Platform engineer desk02 → 2ca0eb6. [Binding matrix](binding.md).
  Coordinator ran `npm test` after integration, 45 passed. This includes
  the disposable HTTP, CLI and fresh codemode fixture. Browser checks follow.
  The backed Python runner needed a fixed working directory. An untrusted
  launch directory could otherwise shadow relative adapter code.
- Independent design desk06 → 029e790. [Commitment and caps](protocol.md).
  Regenerated the private plan byte-for-byte before the author received
  the packet. Its directory is outside this checkout. No campaign or
  participant run. Budget and campaign spend $0.

## 2026-12-12 · Author and reviewed desk

Coordinator and fresh Codex author /root/author. A0 is the supplied
arcAuthor at 5908f5a. The exact offline packet from a home holding only
arcAuthor, ask results, receipts, first.json and choices.md are local under
`~/.local/share/arc-eval-author/2026-12-12/`. The packet used read-only
projections of C0 from spike.py, the binding contract and Arc responses
for authoring, draftUniverse meaning and source. Packet manifest SHA-256
40ab0911037fddf48725dcc831d62f0045830eac01923e341d00a0fc82d86bfb.
The fork received only the 03 prompt and packet access instructions. It
used local shell and Python. Tool restrictions were by instruction, without
OS isolation. GPT-6 Codex worker settings were inherited. Exact serving
revision, reasoning usage and worker billing are unknown. This is
development work, excluded from blind calibration. No external provider
dispatch, $0 campaign spend.

D0 SHA-256 a5d03928f8c85ad289d3e6b7efe8b7f6d4fcaef8fa3ba84aa501b4e7ce447d01.
`node trials/desk/check-first.ts` reopens the unedited proposal in a
disposable home. Reviewed executable sources before use. First draft
proposed and listed step4Guide, step4Design, step4Stats, step4Pairs,
step4Rows, step4Trace on step4Spike. All were available. No consumer
held them during direct validation. Named key collisions with installed
sources prevented reopening, so reviewed keys have distinct names.
The first draft scored the recorded 344/360 and joined entry 11. Its
paired sensitivity check found C/H3 minus C/H2 uncached input +5,524
tokens over 72 pairs but −31,157 without adapt-6. This is descriptive.

The reviewed condition keeps the author's experiment as one subject,
preserves row access as recordedAttempts and uses experiment for scheduled
comparisons and observation for reviewed evidence. See keys/, home.json,
universes/step4 and src/desk/trace.py. This removes repeated auditing code
and avoids sending a 500-id hold list on drill-down. The first draft's
general statistics and paired sensitivity remain available in D0. Diff
the source maps against first.json for the full intervention. The CLI
and Arc check starts holding only home. Run `node trials/desk/check.ts`.
A staged integration ran 46 tests. The next gate is browser acceptance
and independent review, before adding any source.

## 2026-12-12 · Historical acceptance and decision

- Coordinator integrated reviewed desk 296eecd, UI engineer d1b81bd,
  Chromium checks and campaign estimate d67e549, gap check 4b23886 and
  independent reviewer a5e28ec. Run the [operating checks](operate.md).
  D0 remains a private first draft. Reopen the reviewed condition from
  those source versions in a fresh home. H3 holds only home for the
  scripted investigation. The reviewed subject lists spikeGuide,
  experiment, observation and recordedAttempts. Code lives under keys/,
  src/evidence and src/desk. No new runner, report backend or model wiring.
- CLI, Chromium and a fresh Pi Durable session reached
  `spike-91-153a583cab563a3e`. Each returned output SHA-256
  `e59a6ec816487b7c92646a23bc5fc06a55813ec689caeaff6544fb4050a181b7`.
  The retained home is `data/desk-evidence/arc-desk-zHc6dU`. Set
  ARC_DATA_DIR to its absolute path. Ask conversation
  `01a26b02-ba45-7040-8391-d095e371d200` for asked. CLI, browser and
  Arc inspection receipts are respectively `receipt.8e7eaa06513e41fe908e41c2`,
  `receipt.fe9a5ed51fa74ffaa4bdb6ce` and `receipt.423ff22e3758faf1bf0bfbfc`.
  Those are inspections. Original Pi entries 11 and 12 and historical
  deliveries 1 and 2 remain in results/storage-step4.
- Local evidence in `data/desk-evidence/` includes arc.json, live.json,
  comparison.png, live.png, mobile.png, gap.png, gap.json, ledger.json,
  candidate-X.json and the pre-explanation assessment initial.md.
  Chromium 153 verified wide and narrow layouts, keyboard drill, a copied
  CLI command, refresh, history, an unknown synced key in all three clients
  and untrusted output. Immediate reload first lost an expanded panel.
  Observing its open attribute fixed this. An absent archive initially
  exposed a local filename for an unrelated cell. The final check reports
  incomplete authentication and retains the answer across all three surfaces.
  A regression also caught ARC_DATA_DIR overriding temporary draft storage.
  Draft author and trial now use explicit paths. The baseline full type check
  still lacks declarations for proper-lockfile. No provider changes.
- [07 verdicts and negative controls](audit.md). The ledger verified 720 databases,
  360 complete submissions and 1,246 assistant messages. Nine misses were
  abstentions. A passing answer used a cross-arc variant. Ten first turns
  show cache reads. The saved score stands. A no-source explanation fails.
  We cannot establish causal superiority, cold-cache independence, discarded
  retries, provider wire input or billing. No additional corpus admitted.
- Spend $0 against $0 authorized for external evaluation. No paid campaign.
  Next assignment is 05 offline recovery and idempotency under a faux provider.
  Before any dispatch, require isolation, an isolated replacement author and
  agreement on the [proposed $6.21 calibration envelope](campaign.md).
  Preserve E0 and C0. The next hypothesis is that a small initial working
  set can retain supported coverage on unseen questions with less cumulative
  input. Calibration is for cost and variance. Defer confirmation, key
  ablations and transfer to separately approved rounds.

Verification at close passed 47 Node tests, the three independent challenge
tests, both desk checks, direct reconciliation and both Chromium paths.
Browser tests used the local Playwright 1.63.0 installation at
`~/code/arc-projects/desk-kit/node_modules/playwright/index.mjs`.

## Round 2 · Briefs ready

[Coordinator prompt and assignments 08–12](round-2/README.md). The owner found the existing comparison difficult to understand despite passing browser checks. Capture the baseline before changing it. Redesign comprehension and composition alongside offline execution, then independently evaluate the implementation and challenge the evaluator. The prior historical evidence and campaign commitments remain frozen. This entry records planning only.

## 2026-12-12 · Round 2 · Implementation, independent study and one repair

The desk now contains its own evaluation. Run
`ARC_DATA_DIR="$(mktemp -d)" bin/desk`. Open Experiments, then the original
desk study, the first redesign or the retest. See [results and next
assignment](round-2/outcome.md), [verified commands](operate.md),
[study](round-2/study.md) and [review](round-2/verdict.md).

- Baseline 905ba1d. 47 tests passed, yet the owner could not understand
  the screen. Before edits, 11 froze R2.1, its private tasks and an initial
  five-goal browser session. The separate running copies and manifests
  under `data/round2/{baseline,candidate,retest}` have no published findings.
  C0, E0, the author packet and original audit remain separate.
- 10 → 95f7c6c [local worker](round-2/worker.md), coordinator → 2d876bd
  [bindings](binding.md), 09 → 45e977d [composition](round-2/composition.md),
  08 → 8a8d413 [journey](round-2/journey.md). C1 matched the frozen product
  SHA-256 manifest 7ef309a82a06. A fresh agent completed five shared tasks
  versus four in the original session. The evaluator reproduced a broken
  run URL. Readers counted filtered attempts manually. One evidence label
  was separated from its delivery. The [repair record](round-2/repairs.md)
  retains other failures, including stale status across tabs.
- 1335abe · C2 f85c7db99322. A third fresh agent completed five shared
  tasks, resumed interrupted work and saved a second judgement. Reopening
  a paused run and tracking another client's resume worked. Human
  comprehension and full assistive technology use remain unverified.
  The evaluator itself missed a planted false filtered label and crashed
  on a missing UI request. 12 recorded both, supplemented the checks and
  replayed all cases with controls. No credit assigned for changing tests.
- Local records under `data/round2/study` include `graded.json` (2c83c7057f9b)
  and `graded-r2.json` (ace76e8f7ba2). The independent review is under
  `data/round2/review`. `trials/desk/import-study.py` verifies the grade files
  and writes three reviewed records in `universes/study`. The tests read
  through experiment and observation, preserving full version, ratings,
  dissent, artifact hashes and local evidence paths. Stable examples are
  studyOriginal/A-goal1, studyDesk/B-navigation and studyRetest/C-navigation.
- Verification covers 61 Node tests, the historical reconciliation and
  original challenges, both desk checks, Chromium including missing trace,
  all imported findings, the independent replay and planted defects.
  The original archive still gives 344 of 360. TypeScript still lacks
  proper-lockfile declarations at src/model.ts. No changes to provider
  wiring. Spend $0 against $0 external authorization. No paid campaign.

Next assignment — run an uncoached first-use session with a person in
the isolated C2 copy. Record their explanation of the counts, what was
delivered and what remains unknown. Do not expose study results first.

Independent checks d7b7513 and review 25fac4d. All 42 published findings
(5 original, 20 candidate and 17 retest) opened at both widths without a
run command. The reviewer verified 146 artifact references. For a matched
repeat, use the repeat labels. The suggested match may use a different
repeat. The review data include both B-goal4's reader pass and the
reviewer's disagreement about ease of use. See `data/round2/final`.

## 2026-12-12 · Backend status after Round 2

**The desk can investigate past model runs and manage local scripted runs. It cannot yet launch a real model evaluation.** UI work is paused. Focus on the backend.

- Historical inspection and rescoring work. The desk also exposes 42 findings from the evaluation of its own implementation. Those findings do not establish which Arc authoring strategy uses the least context.
- The local worker persists progress, handles interruption, cancellation and duplicate requests, and reconciles uncertain outcomes against a separate dispatch log. The 61-test suite passed at review. Recovery was tested with a scripted provider on two addition questions. Real provider recovery remains unverified.
- [worker.py](../../src/runs/worker.py) accepts only the scripted provider. The offline-only brief limited implementation as well as spending. External campaign spend was zero. The proposed pilot remains unapproved.

### Next backend milestone

Trace one configurable case through the existing model path before building more infrastructure. Start with [smoke-arc.ts](../../src/smoke-arc.ts) for real Pi Durable execution, ~/code/arc-core/tools/arc-object/src/eval/run.ts for prior scheduling, scoring and usage capture, and ~/code/arc-projects/desk-kit/desk_kit/pi.py for the desk harness. Check compatibility before reusing code. Leave provider wiring and original archives intact.

Connect a task, model, held arcs and scorer to a tracked attempt. Recover its answer, usage, asks and judgement through the desk. Exercise the same path offline with a faux model and keep actual paid dispatch separately gated. Record the first real run as unverified until it happens. Authoring rounds, key selection and context-efficiency comparisons remain open.
