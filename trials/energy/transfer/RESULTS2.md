# The original selective design used less context in all six pairs

**Energy transfer 2 · 12 December 2026.** Keep the [original selective universe](selective.json) as the benchmark. Arc Author's [revision](revised.json) preserved all 24 scored facts and cut opening input by 27.7%. Over complete sessions it used **20.7% more input**. The [decision rule](plan2.md) ranks accuracy first, then cumulative consumer input including cache reads and writes.

## What changed after feedback

A fresh Arc Author session received the winning draft and [feedback from the first study](feedback.md). It merged the totals and rows keys into one key, shortened the visible description, made field discovery the default, and added field names to validation errors. The draft kept access to every field. Both designs returned identical engine rows and totals in a separate offline check.

| New question | Original input, repeats 1 / 2 | Revised input, repeats 1 / 2 | Correct fields per design |
| --- | ---: | ---: | ---: |
| Power desk daily P&L | 13,455 / 13,502 | 16,209 / 16,226 | 8/8 |
| Maturity risk | 8,680 / 8,718 | 11,147 / 11,212 | 8/8 |
| Trader sensitivity to EURUSD | 9,770 / 9,870 | 11,229 / 11,226 | 8/8 |
| **Total** | **63,995** | **77,249** | **24/24** |

| Six answering sessions | Original | Revised |
| --- | ---: | ---: |
| Fully correct answers | 6/6 | 6/6 |
| Opening input tokens, summed | 11,704 | 8,464 |
| Later input tokens, summed | 52,291 | 68,785 |
| Cache reads, included in cumulative input | 13,056 | 37,760 |
| Output tokens | 1,802 | 2,090 |
| Arc asks | 20 | 36 |
| Model requests | 20 | 26 |
| Summed session time | 73.37 s | 88.07 s |
| Estimated consumer cost (USD) | 0.121204 | 0.103654 |

The revision saved 540 tokens on every opening request. Each revised session then used one extra model request. All six fetched both the key's source and its full documentation, and the tool outputs appeared in the prepared provider requests. The original fetched source twice and full documentation zero times. Of 43,486 bytes retrieved by revised scripts, 33,420 were source or documentation. Retrieval bytes and model input tokens measure different things.

For example, in the first daily P&L pair the revised consumer printed the guide and source, then printed the full key description and asked for two field lists. The original started with the guide and a single list of position fields. Both answered correctly. These traces suggest a follow-up test that changes only the visible description and keeps the two original keys. Include the units, table names and how to select fields. The revision changed several things together, so this study cannot attribute the difference to any one change.

## Cost and limits

The revision's estimated consumer cost was 14.5% lower with 24,704 additional cache reads. Cache reuse can vary. The new author session used 10,033 input and 2,209 output tokens, estimated at $0.034374. This round's combined estimate was $0.259231, excluding the reused author's prior cost. Catalog prices do not establish actual billing.

The [questions and references](../../../universes/evaluations/energyTransfer2.json) were frozen before the revision. Both authors' recorded requests were checked for the withheld prompts. The author had the engine and Arc Author tools in a separate home with source variants disabled. Isolation was at the Arc level. We used one synthetic portfolio, three questions and one revision. The second repeat reversed order. No scheduled attempt was replaced, and there were no ask or script failures. Both designs reached the score ceiling. This tests the resulting designs and cannot establish the causal effect of feedback on future authors.

## Verify offline

The [audit](audit.ts) checks the supplied feedback, model, independent session IDs, held subject, prompt, scorer, draft and definition fingerprints, token sums, scores, ask receipts and prepared tool outputs. It uses local evidence stored under data. The raw-row and view checks also use the local energy project.

```sh
python3 trials/energy/transfer/reference.py
node trials/energy/transfer/check.ts
node trials/energy/transfer/audit.ts followup
ARC_DATA_DIR="$PWD/data/energy-evaluator" bin/arc ask energyTransfer2 evaluationRun '{"view":"list"}'
ARC_DATA_DIR="$PWD/data/energy-evaluator" bin/arc ask energyTransfer2 evaluationRun '{"view":"compare","id":"transfer-2-daily-selective-1","other":"transfer-2-daily-revised-1"}'
```
