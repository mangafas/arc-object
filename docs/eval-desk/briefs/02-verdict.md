# Brief 2 · verdict

Verified at commit `e086fde` ("brief 2: hand-off"). I did not read the hand-off.

Setup:

```sh
git clone /Users/mangafas/code/arc-object repo && cd repo && git checkout e086fde && npm ci
```

Check 7 ran in a second clone, `fresh`, made the same way. Every tamper experiment ran on a disposable `rsync` copy of `fresh` (with its synced `data/`), or on faux homes under the scratch folder. Neither clone had a `data/` folder before the first command. On this machine, the CLI runs used `HOME=<empty dir>`, so `~/code/arc-projects` and `~/code/arc-core` did not resolve. No paid runs and no network model calls were made. Providers were the faux provider in `test/faux.ts` and nothing else.

Three things in the brief are tested by `test/integrity.test.ts` with a synthetic `warehouse` evaluation. I reran those as my own scripts, which print their outputs and use faux homes. I also ran the same tampering, where it applies, against the tracked Energy evidence through the CLI key (`bin/arc ask <evaluation> evaluationRun '{"view":"verify"}'`).

| # | Check | Result |
|---|---|---|
| 1 | `npm test` passes, integrity tests offline | pass |
| 2 | Fake tokens give a seal mismatch; a changed cached total gives a derived-usage mismatch | pass |
| 3 | Planted reference is contaminated; default `experiment` excludes it and reports 1 excluded | pass |
| 4 | A tool result holding the reference is not flagged | pass |
| 5 | One changed byte in an answer, and separately in a judgement verdict, gives red | pass (with an observation, below) |
| 6 | A deleted trace gives unknown; `input` reports the unknown count | pass |
| 7 | A fresh clone reproduces the published totals; snapshot checks report unknown with a reason | pass |
| 8 | Fail, fail, answer with retries gives 3 recorded requests; the cap counts all three | pass |
| 9 | With the scorer source missing, records still open and verify reports unknown | pass |
| 10 | `rg` for secrets in `evidence/` returns nothing | pass |

## 1 · `npm test`: pass

```
$ npm test
...
1..67
# tests 93
# suites 9
# pass 92
# fail 0
# cancelled 0
# skipped 1
```

The one skipped test is `test/judgement.test.ts` "published Energy totals, input and original score receipts survive migration". It has `{ skip: !existsSync(energy) }`, which needs the ignored local `data/energy-evaluator`. `test/integrity.test.ts` contains 8 tests, and all passed. They cover checks 2, 3, 4, 5, 6, 7, 8 and 9, using a synthetic faux home plus the tracked evidence. `git status` was clean after the run.

## 2 · Fake tokens and cached totals: pass

On the tracked evidence, CLI copy `c2a`, I added 50,000 to `evidence.responses[0].usage.input` of `evidence/energyTransfer/transfer-1-gas-broad-1/result.json`:

```
$ bin/arc ask energyTransfer evaluationRun '{"view":"verify"}'
counts {"contaminated": 0, "ok": 0, "red": 1, "unknown": 11}
transfer-1-gas-broad-1 red contaminated=False usageKnown=False [{"code": "seal mismatch", "detail": "The record differs from its seal.", "level": "red"}, {"code": "snapshot unchecked", ...}]
$ bin/arc ask energyTransfer experiment '{"view":"selection","by":["condition"],"measures":["points","possible","input"]}'
[{"condition": "broad", "input": null, "points": 24, "possible": 24, "unknown": {"input": 1}, ...}, {"condition": "selective", "input": 75168, ...}]
```

The forged tokens never reach a total. Input becomes `null` with `unknown: {input: 1}`.

On the faux home (`checks.ts`), I ran a sealed `warehouse` attempt, then copied the home:

```
[check 2a] +50000 input: {"state":"red","usageKnown":false,"reasons":["seal mismatch: The record differs from its seal.","derived usage mismatch: inputTokens derived 52468, cached 2468"]}
  cached summary before {"requests":2,"responses":2,"inputTokens":2468,"outputTokens":31,"costUsd":0}
[check 2b] cached summary +1: {"state":"red","usageKnown":true,"reasons":["derived usage mismatch: inputTokens derived 2468, cached 2469"]}
```

In 2b I changed only `state.json` `summary.inputTokens`, and the only reason given is a derived-usage mismatch. The tracked legacy `result.json` records have no cached summary, so 2b could only be exercised on a newly written attempt.

## 3 · Planted reference: pass

On the tracked evidence, copy `c3`, I appended ` Hint: the position is EN-013.` to the prompt. `EN-013` is the `gas` reference position.

```
transfer-1-gas-broad-1 red contaminated=True [seal mismatch, {"code": "contaminated", "detail": "Reference value before the subject acted: \"EN-013\" in prompt"}, snapshot unchecked]
default:  rows [{"attempted": 5, "condition": "broad", "excluded": 1, "input": 130361, "points": 20, "possible": 20}, {"attempted": 6, "condition": "selective", ...}]
          totals {"attempted": 11, "excluded": 1, "input": 205529, "points": 44, "possible": 44}
include:  rows [{"attempted": 6, "condition": "broad", "input": null, "unknown": {"input": 1}, "points": 24, ...}, ...]
```

Number normalisation: planting `-$736,505` matched the reference `fxDelta` `-736505`, and it was reported as `"-736505 in prompt"`.

On the faux home, with ` The code is Q9.` planted in `given.prompt` and the opening user block:

```
[check 3] {"state":"red","contaminated":true,"reasons":["seal mismatch: ...","contaminated: Reference value before the subject acted: \"Q9\" in prompt; \"Q9\" in opening context"]}
  default rows: [{"attempted":0,"condition":"guide","excluded":1,...},{"attempted":0,"condition":"inline","excluded":1,...}]
[check 3 variant] number 12 planted only in opening user block: contaminated: "12 in opening context"
```

The `inline` condition of `warehouse` hands the answer inline by design, so it is already contaminated in the untouched base home. That is why the faux totals show 2 excluded. The tracked-evidence run is the clean "one excluded" case.

## 4 · Tool results allowed: pass

```
[check 4] trace.actions contains Q9: true | prompt/opening contain Q9: false
[base] verify guide {"state":"ok","contaminated":false,"usageKnown":true,"reasons":[]}
```

## 5 · One changed byte: pass

On the tracked evidence, I changed one character of the answer (`EN-013` to `EN-014`):

```
transfer-1-gas-broad-1 red contaminated=False usageKnown=False [{"code": "seal mismatch", "detail": "The record differs from its seal."}, snapshot unchecked]
```

Next, I changed one `"verdict":"correct"` to `"incorrect"` in `data/judgements/energyTransfer/judgement.energyTransfer.70e765ad....json`:

```
transfer-1-gas-broad-1 red usageKnown=True [snapshot unchecked, {"code": "seal mismatch", "detail": "judgement.energyTransfer.70e765ad8a22c59ba4f595cc625a6cda differs from its seal."}]
```

The faux home gave the same results: answer `Q9` to `Q8` is red with a seal mismatch, and the judgement verdict is red with `seal mismatch: judgement.warehouse.… differs from its seal`.

**Observation.** After a judgement file has been edited, any path that runs `migrateJudgements` throws before verify can run. That covers `bin/arc sync`, `openEvaluator` and so `freeze.ts`:

```
$ bin/arc sync      # in the copy with the edited judgement
Error: Conflicting saved judgement      (src/evaluation/judgement.ts:117)
sync exit=1
```

My faux script hit the same throw when it opened the home after the edit. `test/integrity.test.ts` avoids it because it opens the copied home first and edits the judgement afterwards. Verify through the key and CLI still returns red. Re-syncing a tampered home fails loudly instead of showing a red mark.

## 6 · Missing evidence stays unknown: pass

On the tracked evidence, I deleted `evidence.trace`:

```
transfer-1-gas-broad-1 unknown usageKnown=False [missing trace, unobserved requests, opening unavailable, snapshot unchecked]
rows [{"attempted": 6, "condition": "broad", "input": null, "unknown": {"input": 1}}, {"attempted": 6, "condition": "selective", "input": 75168}]
totals {"attempted": 12, "input": null, "unknown": {"input": 1}}
```

On the faux home, I deleted `trace` from `attempt.json`:

```
[check 6] {"state":"unknown","usageKnown":false,"reasons":["missing trace: The sealed trace was removed."]}
  rows [{"attempted":1,"condition":"guide","input":null,"points":2,"unknown":{"input":1}}, ...] totals {"attempted":2,"input":null,"points":4,"unknown":{"input":1}}
```

## 7 · Fresh clone: pass

I made a new clone, `fresh`, ran `npm ci` (exit 0) and confirmed there was no `data/`. With `HOME` set to an empty directory, a direct `ask` first returned `unknown-arc`, because an empty home has no arcs until `bin/arc sync` runs. After `bin/arc sync`:

```
$ bin/arc ask energyTransfer experiment '{"view":"selection","by":["condition"],"measures":["points","possible","input"]}'
rows: broad input 138594 points 24/24; selective input 75168 points 24/24
$ bin/arc ask energyTransfer2 experiment '{...same...}'
rows: selective input 63995 points 24/24; revised input 77249 points 24/24
$ bin/arc ask energyRisk evaluationRun '{"view":"list"}'   then, per id, score(submission) vs saved grade
energy-evidence-01 rescored=0 6 saved=0 6
energy-evidence-02 rescored=6 6 saved=6 6
energy-jointshock-h3 rescored=6 6 saved=6 6
energy-programmable-01 rescored=6 6 saved=6 6
```

All of these match brief 1, check 8. Verify on the fresh clone:

```
energyTransfer  {"counts": {"contaminated": 0, "ok": 0, "red": 0, "unknown": 12}}  all: snapshot unchecked "No snapshot root, so 2 snapshot inputs were not checked."
energyTransfer2 {"counts": {"contaminated": 0, "ok": 0, "red": 0, "unknown": 12}}  all: snapshot unchecked
energyRisk      {"counts": {"contaminated": 0, "ok": 0, "red": 0, "unknown": 4}}   2 x [snapshot unchecked]; 2 x [missing trace, unobserved requests, opening unavailable, snapshot unchecked]
```

I also ran the rewritten `trials/energy/transfer/audit.ts` (exit 0) and `audit.ts followup` (exit 0) on the fresh clone. They reproduce broad 24 / 138,594, selective 24 / 75,168, selective 24 / 63,995 and revised 24 / 77,249, each with `verify { red: 0, unknown: 12 }`.

## 8 · Retries are counted: pass

`retry.ts` uses a faux provider that returns two 503 errors and then an answer, with `maxRetries: 3` and `maxSessions: 100`:

```
[high]  maxInputTokens=1000000 provider requests: 3 attempt.requests: 3 responses: 3 stopReasons: error,error,stop per-response input: 17,17,17 state usage: {"sessions":1,"inputTokens":51,"costUsd":0} request events: 3
        second slot: completed
[tight] maxInputTokens=40 (above one response's 17, below the three-request sum 51) ...same first slot...
        second slot: stopped overrun: null error: maxInputTokens reached
```

The cap counts the input of all three requests. If only the last request counted, the total would be 17 and the second slot would have run.

## 9 · Missing scorer source: pass

In copy `c9` I ran `rm keys/score/source.py`, then:

```
energyTransfer transfer-1-gas-broad-1  evaluationRun view:attempt exit=0 stdout_bytes=78997 receipt_status=ok
energyRisk     energy-evidence-02      evaluationRun view:attempt exit=0 stdout_bytes=210275 receipt_status=ok
judgements: 1 [(4, 4)]   /   judgements: 1 [(6, 6)]
transfer-1-gas-broad-1 unknown [snapshot unchecked, {"code": "scorer missing", "detail": "The score key has no source, so grades cannot be re-derived."}]
energy-evidence-02     unknown [snapshot unchecked, scorer missing]
experiment totals unchanged: broad 24/24 138594, selective 24/24 75168
```

## 10 · No secrets tracked: pass

```
$ rg -n "sk-|Bearer |encrypted_content|refresh_token" evidence/
$ echo $?
1
```

The output was empty. The same pattern through `grep -rnE` also printed nothing (exit 1). An extra scan for `thinkingSignature|"signature"|access_token|api_key|apiKey|reasoning_content` found nothing either. `evidence/` tracks 29 files (2.8 MB).

## Claims I could not check, and other observations

- **Desk surface (step 7).** I confirmed that `src/ui/{views.js,workspace.js,desk.css}` and `src/desk/{read.py,evaluations.py}` mention `contaminated` and `excluded`. I did not open the desk in a browser, so I have not seen the red, unknown and contaminated marks or the excluded counts rendered.
- **Step 5, requests the hooks cannot observe.** The brief sends these to the hand-off's Unknown section, which I did not read. I could not check that list. Verify reports `unobserved requests` for the two older energyRisk records.
- **Step 6, the list of what was stripped.** This also lives in the hand-off, so I did not check it. I only confirmed the absence of the listed patterns. The tracked traces still contain 110 occurrences of the string `arc-projects/energy-portfolio` inside recorded tool text. The runtime never reads these paths.
- **Real provider retries.** Check 8 covers the faux provider only. I made no run through `src/model.ts`, by design.
- **Verify needs `src/evaluation/verify.ts` beside the working directory.** In a home opened with a custom definitions root (the retry scenario, cwd = that root), `verify()` threw `code key failed: ValueError: Verifier unavailable` (`keys/evaluationRun/source.py:225`). Verify works from the repository and its clones.
- **Check 5 and re-sync.** See the observation under check 5: after a judgement edit, `bin/arc sync` throws `Conflicting saved judgement`.
- I left the original repository `/Users/mangafas/code/arc-object` untouched. In this clone, the only file added is this verdict.
