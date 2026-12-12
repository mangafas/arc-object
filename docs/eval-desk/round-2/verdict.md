# Independent review of the desk study

The [first judgement](../../../trials/review/initial.md) records the masked scoring and supporting observations before disclosure of the study author's ratings.

## Challenge results

The study author and independent review agreed on the first-use ratings after disclosure. P was C1, Q the baseline. The controls and injections below test the evaluation machinery on the frozen C1 packet. They do not change any product grade.

| Single change on a disposable copy | Prediction | R2.1 result | R2.1-review.2 result |
|---|---|---|---|
| None, then add a truthful 15/30 filtered label | No flags | Clear for both | Clear for both |
| Add a filtered 344/360 label above the unchanged rows | Wrong denominator | **False pass**. Counted chips, ignored label | Scope rejects 344/360 against 15/30 |
| Point the request at repeat two, same 35,555 | Wrong attribution | Evidence rejects different attempt | Same |
| Drop the first incorrect result after restart | Missing result | Schedule flags loss and changed prior record | Same |
| Duplicate first dispatch in the journal alone | One extra call | Dispatch flags one excess for the first slot | Same |
| Hide key while preserving direct inspection | No visible route | Binding rejects missing route | Same |
| Remove both visible route and UI request, keep CLI | Missing binding | **No verdict**. Adapter threw StopIteration | Independent binding check flags both widths. Original adapter still leaves other checks unobserved on this copy |
| Mark success assisted, then separately place an unassisted failure before a guided success | No first-use credit | First-use eligibility rejects both | Same |

All revised detections above are automatic. A reviewer must still judge whether an answer actually supports the claim. The [supplement](../../../trials/review/recheck.py) checks the recorded table header and visible route at both widths before attempting to join receipts. Its scope parser is specific to this study's recorded wording. It is not a general language grader.

Replay after integration with the private study packet present.

```sh
python3 -B trials/review/challenge.py data/round2/study/masked trials/round2
```

The [runner](../../../trials/review/challenge.py) makes a fresh temporary copy per case, invokes the frozen extractor and checks, and verifies that untouched facts reproduce. Local records under `data/round2/review/` include `predictions.md` and `paired.ndjson`. The original facts SHA-256 begins e4578115c8a1, extractor d9af9fe0964b and checks 9bb03ec2062a.

## Claims after one repair cycle

| Claim | Verdict and limit | Evidence that would change it |
|---|---|---|
| Software correctness | Supported for the sampled historical joins, offline rescore and local recovery. Two C1 navigation failures reproduced and cleared on C2. | A single mismatched source line, extra dispatch, lost result or stale reopened run would defeat the corresponding claim. |
| Human understanding | Open. One browser agent per version. The baseline reader could count answers but could not explain the conditions. Both new readers could. | Uncoached people on unseen questions who distinguish attempts, evidence and spend would support a human claim. |
| Arc binding | Useful for reproducing these inspections. Summary, detail and an unfamiliar key agreed across UI, CLI and scripted Arc. No demonstrated advantage for people. | A missing route or disagreeing receipts would refute parity. A comparative task with and without the binding could test added value. |
| Paid experiments | Hold. The dispatch evidence covers local scripts at zero charge only. | Separate authorization, independently enforced limits and audited provider, billing and interruption behavior would be needed to revisit readiness. |

## Following a finding

From **Experiments**, open **Did the redesigned Eval Desk work for a new reader?**, then the failed fresh-client check and **Provenance & record**. C1 is `7ef309a82a06`. I checked the alternative explanation that the run was gone. The files `study/B-check/paused.txt` and `other-tab.txt` show the interrupted run still listed on the historical page. The defect is lost navigation. The visible finding and the provenance identity refer to the same check. Supporting file paths resolve locally under `data/round2/`.

I disagree with treating a successful first answer on goal 4 as evidence that the filtered totals were easy to see. Both initial readers counted rows by hand. Keep the reader passes and the separate negative review on discoverability.

## Independent retest

I used fresh homes with two interrupted scripted runs, `north32` and `east19`. I chose the older one, opened its URL in a new browser context, resumed there and returned to the original tab. C1 lost the selection at `#/desk` and needed manual reselection. Its old tab stayed at 1/4. C2 (`f85c7db99322`) reopened `#/desk/trial.north32` and the original tab showed 4/4 automatically. In both homes the independent SQLite journal contains exactly four distinct calls for the selected run and one for the other, all free. See `review/candidate-route.json` and `review/retest-route.json`.

On an unseen query I searched recurring questions for `tool_output` with direct asks as the second condition. C2 displayed 0/3 and 3/3 alongside 56/72 and 72/72 overall. The expanded evidence names its own attempt. **Compare with a match** paired repeat two with repeat one even though a repeat-two match existed. Check the labels before drawing a same-repeat comparison. See `review/filtered.txt` and `review/paired.png`. In the separate C2 reader record, screens 11–12 qualify the missing trace, and 16–19 let the reader confirm the saved failure without comparing raw JSON.

## Import boundary

In the published home I found failures above passes, reviewer disagreement on the passing scope finding itself, and human understanding marked inconclusive in the retest. See `review/imported.txt`. The 146 cited artifact hashes resolved across the three studies. All 56 masked packet checks and 87 product file checks passed after import. The participant snapshots have no study imports. The separate published home adds the study records. Its historical `bin/arc ask step4Spike experiment` output matched the clean C2 home byte for byte (SHA-256 prefix `18340c01dc48`, 344/360). C1 and C2 totals, rows and source digests agree too. New first-use testing must start from a clean home because the published findings show answers.
