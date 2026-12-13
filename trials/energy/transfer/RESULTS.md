# Selective access preserved all 24 answers with 45.8% fewer input tokens

**12 December 2026 · Energy transfer 1.** Use the [selective universe](selective.json) as the starting point for the next authoring round. On the [three withheld questions](../../../universes/evaluations/energyTransfer.json), both designs got all four fields right in each of six fresh sessions. The [broad universe](broad.json) returned complete engine results. The selective one separated totals from filterable rows and let the agent request named fields.

## Answering sessions

| Question | Broad input, repeats 1 / 2 | Selective input, repeats 1 / 2 | Fields correct per design |
| --- | ---: | ---: | ---: |
| Natural Gas Desk shock | 8,233 / 23,054 | 8,778 / 13,056 | 8/8 |
| Trader exposure and limits | 19,675 / 19,640 | 12,921 / 12,805 | 8/8 |
| Two volatility scenarios | 33,976 / 34,016 | 13,795 / 13,813 | 8/8 |
| **Total** | **138,594** | **75,168** | **24/24** |

Input sums every answering request, counting cache reads and writes once. It measures cumulative context processed. Initial input was larger with the selective design by 537 tokens in each pair. The longer key descriptions occupied more space before the first call. Both designs used 23 model requests.

| Consumer measure | Broad | Selective |
| --- | ---: | ---: |
| Fully correct sessions | 6/6 | 6/6 |
| Input served from cache | 66,560 | 34,560 |
| Output tokens including reasoning | 1,693 | 1,954 |
| Estimated USD | 0.167654 | 0.104212 |
| Summed session time | 74.95 s | 76.69 s |
| Arc asks | 23 | 29 |
| Bytes returned by Arc to scripts | 144,764 | 10,834 |
| Failed asks / failed scripts | 0 / 0 | 1 / 0 |

Selective access saved 63,426 input tokens and 37.8% of estimated consumer cost. It required six more asks and took 1.74 seconds longer in aggregate. The estimates use the model catalog. Actual subscription billing is unknown.

**One-time authorship.** The broad author used 7,455 input and 896 output tokens ($0.018763 estimated). The selective author used 7,221 input and 2,207 output ($0.031405). Including authorship, estimated totals were $0.186417 and $0.135617 respectively. The whole study cost about $0.3220 API-equivalent.

## What the traces show

- **Volatility accounted for 40,384 of the 63,426 tokens saved.** The broad scripts stored both scenario books and printed both back into the conversation. The selective scripts retrieved just the stress totals and market labels with stress P&L. In repeat 1 the second script returned 36,739 versus 876 characters to the next request.
- **Selective won five of six pairs.** In gas repeat 1, broad used 545 fewer input tokens. In repeat 2, broad first queried all traders with fractional shocks, then corrected the scope and units. Both calls succeeded. A successful receipt alone does not establish a correct query.
- **The selective agent recovered from one failed ask.** On limits repeat 2 it requested gross_energy from the trader table. It inspected the available fields and computed energy-only gross from positions. The error and its recovery remain in the measured totals.

For the next round, test shorter key descriptions that keep units, scope and field discovery visible. Test an instruction to store full results and return only the computed facts. These are hypotheses for fresh questions.

## Scope and checks

The [plan](plan.md) fixed the scoring rule, order and repeats before authorship. Two independent Pi Durable sessions used Arc Author, the same engine source, and different access briefs. We reviewed their Python views and supplied the same adapter to the original engine. An independent decimal calculation from the snapshot verified every reference field. Each consumer started with H3, codemode, one subject and disabled variants. All sessions used GPT-6.1 Sol with high reasoning. The audit verified distinct sessions, exact prompts, frozen proposals, scores, receipts and prepared tool outputs. No scheduled attempt was replaced.

This is a small development study. The agents had separate Arc homes and restricted tools, without OS-level isolation. Three distinct questions, two repeats, one synthetic portfolio and one author per design limit generalization. The score measures factual answers. It cannot distinguish deeper understanding once both designs reach full marks. Which parts of the interface caused the difference remains open.

## Reproduce the checks

From the repository root, the following commands use no provider calls. The first two require the original local portfolio checkout. The audit requires the local author and attempt records under data.

```sh
python3 trials/energy/transfer/reference.py
node trials/energy/transfer/check.ts
node trials/energy/transfer/audit.ts
ARC_DATA_DIR="$PWD/data/energy-evaluator" bin/arc ask energyTransfer evaluationRun '{"view":"list"}'
ARC_DATA_DIR="$PWD/data/energy-evaluator" bin/arc ask energyTransfer evaluationRun '{"view":"compare","id":"transfer-1-volatility-broad-1","other":"transfer-1-volatility-selective-1"}'
```

[Author prompts](author.ts) · [Frozen inputs and schedule](study.ts) · [Consumer execution](run.ts) · [Offline audit](audit.ts)
