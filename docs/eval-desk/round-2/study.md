# Round 2 · first-use study

Study R2.1 frozen 2026-12-12T16:31:06Z against 905ba1df7d04466f716e3a6fbd1026a36e59b126.
The plan, study records and local fixtures are kept separately from the participant homes under `data/round2/study/` in the coordinator checkout.

~~~
9743b58f35bd0f2185a7f382f4bb0a766019d0be050b4afee00feb98fedf1e81  plan-v1.md
b9cb48ec203c6498c291c4ddaa82639b261ffe75cfb5ad6d559c35aebed2a161  results/runs.jsonl
7da5078a738de8434202f01411a93e49a3148562f1ca98cdfac1cca01733ec43  eval/tasks.json
0e9846959040622845b19f12a07e4074b46387d6919c79450c5aa4dcb5a09446  src/eval/score.ts
~~~

Follow-up R2.1.1 reserved for a fresh reader at 2026-12-12T16:41:26Z. SHA-256 of private followup.md is 793f47d0a10ca213c1097aecbd6502112cca01482a66de02ae0a92b5e281157a.

## What happened

Three independent browser agents saw one version each in order. One reader per version is proxy evidence. The owner's earlier confusion remains an observation. Human comprehension and usefulness in actual research are unverified. No paid provider or historical runner was invoked.

| Goal | Original | First candidate | Repair |
| --- | --- | --- | --- |
| Explain the comparison and unit before clicking | Partial, no credit | Pass | Pass |
| Identify the same first repeat, miss and successful comparison | Pass | Pass | Pass |
| Separate supplied code from the cause of a miss | Pass | Pass | Pass |
| Count the filtered comparison separately from overall attempts | Pass | Pass | Pass |
| Identify exactly what survived a missing archive | Pass | Pass | Pass |
| Predict and recover interrupted work | No comparable feature | Pass | Pass |

The original reader reported “I can’t define P, C, H2” and could describe the scores but could not identify the distinction in access. The candidate readers both distinguished supplied information from the ability to look up more information. Before repair, the filtered totals required manual counting. The repaired screen exposed the two counts directly. First-use observations were 4/5, 5/5 and 5/5 respectively on the matched goals. Recovery was a separate 1/1 on each candidate. The final reader also completed the reserved saved-answer check (1/1). They verified the original miss and separate new judgement with zero calls. The first candidate needed raw JSON to verify prior work. The final reader compared visible attempt ids, scores and timestamps. Durations are reader estimates and lower bounds where prompt receipt timing was unavailable. No confident wrong answer, help or timeout was reported. These observations cannot establish a population effect. The reviewer agreed with all eleven initial ratings. Screens and the presence of execution controls could reveal version despite masked labels.

### Machinery

* The original log and task definitions agree on 360 scheduled attempts. Exact answer-string equality agrees with all saved grades on this slice. Source line 91 has the same id and result as the selected miss. The original SQLite archive confirms the delivery, without proving provider receipt or causal use.
* Three inspections across three clients agreed on status and input, source and output hashes. The browser reached a newly synced representation through All keys. The CLI and a fresh scripted Pi session discovered it by meaning. The session replayed the browser's two historical requests. Its five asks returned 182 bytes of tool output carrying receipt ids. This tests interoperability only.
* Each candidate's dedicated test stopped a worker after the first incorrect attempt and resumed through a different client. Both schedules retained four attempts, one incorrect and three correct. Four unique calls matched each schedule, no charge was recorded and each prior record was unchanged. A separate pinned rescore on each candidate made zero calls. The first copied run URL opened the historical experiment in a new tab. After repair the new tab showed the interrupted run and updated after another client resumed.
* Chromium at 390×844 and 1280×800 had no document overflow in the three tested candidate views. Six Tab stops on each overview reached comparison and disclosure controls. These checks leave keyboard-only completion and assistive technology untested. Single cold navigation observations through network idle took 565/559 ms originally and 606/601 ms in the first candidate and 594/597 ms after repair, including the browser's idle wait. Initial reads increased from two to three with local status. Comparing also repeated discovery. No timing inference is justified.

### Reproduction from frozen records

Use the coordinator checkout on the original machine. Keep all records local. The source roots and private identifiers are present in the raw captures. The separate frozen capture directories have no dependency on desk ingestion.

```sh
T="$PWD/trials/round2"
S="$PWD/data/round2/study"
cd "$S"
shasum -a 256 -c a.sha256 C.sha256 graded.sha256 graded-r2.sha256
cd "$S/masked"
shasum -a 256 -c ../packet.sha256
python3 -B "$T/reference.py" | cmp - reference.json
python3 -B "$T/extract.py" | cmp - facts.json
python3 -B "$T/check.py" facts.json reference.json
cd "$S/C-check"
python3 -B "$T/extract.py" | cmp - facts.json
python3 -B "$T/check.py" facts.json reference.json
python3 -B "$T/retest.py"
```

The six checks operate on recorded facts. First-use eligibility checks timing, assistance and completeness. Interpretation requires the separately recorded grades. The reviewer found a false pass when contradictory scope text was added without changing the original counters and an unhandled missing UI request. Preserve the first checks. See the separate review for the versioned challenges. The repair check independently validates the complete visible counter block against the originals at both widths.

For a fresh technical capture, use an empty isolated home, a copied keys directory and the probe declaration in `B-check/desk.json`. Its added Markdown key reads `{arc}.md` with the meaning “Sundial investigation”. Set `E` to an empty absolute evidence directory, `ARC_DATA_DIR=$E/home`, `ARC_KEYS_DIR=$E/keys`, and `ARC_PLAYWRIGHT` to Playwright's index.mjs. Sync only the dedicated declaration. Run `python3 -B trials/round2/interrupt.py` from the chosen frozen version with the checks available. The script kills only the newly launched probe worker. Start the server on port 0 and copy the interrupted status URL into a fresh tab. Resume once in the original tab. Capture both views, summary and the provider SQLite calls independently. Run `node trials/round2/capture.mjs "$URL"` then `node trials/round2/inspect.mjs "$E/requests.json" "$E/inspected.json"` from the checkout. Repeating these actions supplies technical evidence only. Never reuse an exposed participant for a first-use grade.

### Evidence map

`masked/Q` preserves the original session and `masked/P` the first candidate. The logs in `C` are the fresh repair session. `C-check/P` restates these reports with standardized time markers for eligibility checking. Its input excludes the separately graded additional rescore. `B-check` and `C-check` are distinct technical captures. Screens and journals are private. The independent record is `graded.json` for the original comparison and `graded-r2.json` for that same record with the repair observations appended.

| Frozen product | SHA-256 of product manifest |
| --- | --- |
| First candidate | `7ef309a82a06aae0464919d5089696d2c5079745e97348e1b35e44c08c912ce3` |
| Repair | `f85c7db993228fa652ca1699ff09a8e7bc1645fd2c990517d9723246e9035a6d` |

The independent final data SHA-256 is `ace76e8f7ba2729e8152156e6e1f22d6c83a5c256da42796574aa947daafdf01`. Readiness remains limited to the deterministic local path. Paid execution was outside the plan.
