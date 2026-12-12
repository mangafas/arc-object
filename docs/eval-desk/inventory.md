# Spike evidence inventory · 12 December 2026

For the coordinator and reviewer. Exclude this file, the reconciliation output and other answer-bearing material from blind sessions. Keep raw histories and task identifiers local.

## Read the historical slice

From this checkout, with Node ≥ 22.19 and Python 3, run

```sh
export ARC_SPIKE_ROOT="$HOME/code/arc-core/tools/arc-object"
node src/evidence/reconcile.ts
node --test test/evidence.test.ts
```

The first command after setup reads the original files and re-scores their recorded answers using the reviewed, digest-checked `src/eval/score.ts`. It requires no Arc home. It prints input SHA-256s, counts and every attempt in the failing or mixed cells. It fails on digest drift, an unknown scorer, duplicate id, inconsistent task answer, score disagreement, a different headline result or any departure from the scheduled task × {P/H2, T/H2, C/H1, C/H2, C/H3} × {1, 2, 3} attempts. It never loads the experiment runner. The tests exercise a synthetic fixture through the Python code runner.

A code key launched from the checkout root can use

```python
from runpy import run_path
snapshot = run_path("src/evidence/spike.py")["read_spike"]()
```

The adapter reads only `results/runs.jsonl` and `eval/tasks.json` under the root above, which is also its default. Keep only reviewed fields in a representation. Task definitions include private session ids, delivery requests and the expected answers. A task prompt alone cannot establish a model's observed context.

Use only `status == "ok"` to compute historical results. `unavailable` means an input could not be read, `drift` means a file differs from the pinned version, and `invalid` means validation errors on matching inputs. Read `issues` even on drift. A malformed line retains its locator and digest with a reason and null record. Conflicting attempts keep both observations. Resolve the source conflict before counting. Missing counters stay absent. The old runner itself defaulted some absent usage values to zero, so a recorded zero may be ambiguous.

The version is the tuple of `importer`, relative source names and both SHA-256s (`digest`, `task_digest`). Preserve it with each result. Each attempt points to its one-based physical line and hashes the line bytes without the terminator. Its short id uses the line and a hash prefix. A changed line gets a new id. Re-reading is stateless. Original files remain the only store of raw observations. Keep the pinned originals available outside version control to reopen a prior version. A digest can detect loss but cannot recover bytes. To admit a new version, review it separately and retain the previous pins.

## Local sources and joins

Paths below are relative to the spike. Only the first two data files feed the adapter.

| Evidence | Coverage and limits |
| --- | --- |
| `results/runs.jsonl` | Captured summaries from `src/eval/run.ts`. Its `cell` is an attempt id within this file, `task\|arm\|handle_form\|run`. Group by the first three fields. Retry logic can overwrite scratch storage and omit transient failures. Timestamps are UTC. Keep milliseconds, bytes, token counters and estimated API-price USD separate. The reported model string does not pin a weights revision. |
| `eval/tasks.json` | Join `tasks[].id` to `task`. All recorded expected answers agree. `eval/reference.py` computes these from a seeded selection over the old trace database, session manifest and notes. Current inputs may differ. |
| `results/runs-loop1.jsonl`, `results/pilot.jsonl` | Separate outputs of the same runner. All 84 loop and 15 pilot ids also occur in the main file. No pair of id and completion time matches main. The loop covers seven tasks with a changed variant rule. The pilot covers three. Never pool these as repeats. |
| `results/receipts.jsonl` | 40 entries in the default world log from `src/core/world.ts`. No attempt id. The evaluation supplied its own per-attempt SQLite log. A timestamp or matching arc cannot establish attribution. Desk inspection receipts are new events. |
| `results/storage-step4/`, `results/storage/` | Separate private trace candidates. The runner replaces pipes with double underscores, writes a transcript and a receipt database, and sets the request id to the full cell. It deletes existing files for that cell before a run, irrespective of output name. Verify campaign and record linkage before quoting a trace. |
| `results/facts.json`, `results/attribution.json` | The first comes from `test/facts.test.ts` on a faux provider. The second is derived by `src/eval/attribute.ts`. Its 236 detail pairs of cell and time match only the first 236 main lines. Neither supplies a full main-run trace. |
| `RESULTS.md`, `src/eval/report.ts` | Authored claims and a report computed from the main file. Check against the captures. The `source_asked` field excludes up-front deliveries by construction. |

## Coordinator check

The reported 344/360 holds. There are 24 tasks, 120 cells with three attempts each, zero run errors and 30 model ask errors. The 16 misses all occurred in P/H2. Tasks adapt-1 through adapt-5 missed all three attempts each. Only fanout-total-chars-500 had mixed correctness, missing attempt one and passing two and three. Repeated failure does not imply identical answers. The extracted strings varied on adapt-2, adapt-3 and adapt-4.

- **Fact.** Lines 91, 211 and 331 are adapt-1, P/H2, attempts 1–3. All three recorded `35555` against `1635`. The runner extracts the last `ANSWER:` line and strips edge punctuation. The scorer accepts cleaned equality, component-wise comma lists or numeric differences below 1e-9. All three fail.
- **Interpretation.** The answer matches the total across event kinds. A read-only check against the target in `tasks[].hold[1]` using `vault/.arc/traces.sqlite3` found 1,635 message characters, 33,764 tool-call characters and 156 tool-output characters. Only the first kind was requested.
- **Unsupported claim.** Failure proves that P received no key source. The task requests both `textSize` and its `source`, and each attempt records two deliveries. Verify the actual content in the linked trace. Even a verified delivery cannot establish causality.

To reproduce the event totals locally, the following query follows the pinned task's second held id and reads only aggregate lengths. Immutable mode requires a quiescent snapshot with no pending WAL frames.

```sh
python3 -I - <<'PY'
import json, os, sqlite3
from pathlib import Path
root = Path(os.environ["ARC_SPIKE_ROOT"])
tasks = json.loads((root / "eval/tasks.json").read_text())["tasks"]
target = next(t for t in tasks if t["id"] == "adapt-1")["hold"][1]
path = root.parents[1] / "vault/.arc/traces.sqlite3"
wal = Path(str(path) + "-wal")
assert not wal.exists() or wal.stat().st_size == 0
db = sqlite3.connect(path.as_uri() + "?mode=ro&immutable=1", uri=True)
print(db.execute("""
    select e.value ->> '$.kind', sum(length(e.value ->> '$.payload.text'))
    from current_revisions c join revisions r using (revision_fingerprint),
         json_each(r.revision_json, '$.events') e
    where c.session_id = ? group by 1
""", (target,)).fetchall())
db.close()
PY
```

For a future single-case rerun use a separate copy of the historical checkout, input snapshot, runner, model configuration and fresh storage with an explicit budget. The original selector for the first attempt is `--only adapt-1 --arms P --runs 1` with a fresh `--out`. A new output name alone still reuses the storage path. The current scorer and captured answers support offline checking without any provider call.

## Later candidates, excluded from this slice

- In `~/code/arc-projects/credit-portfolio-group/desk`, `PROGRESS.md` describes two reconstructions. The 59 `cleanroom/golden_inputs.json` entries match the projections of `golden/cases.json` onto calc, ident and inputs. Keep expected values, tolerances, the reference, both work directories and comparison logs outside blind inputs. A later attempt followed revisions.
- `trials/energy/results.json` holds conventional, first, revised and reviewed outcomes. The question informed later edits. Treat this as qualitative development history.
- `~/code/arc-core/tools/arc-context/TRACKING-VERIFICATION.md` identifies a Codex occurrence and review artifacts under `vault/.arc/tracking-verification`. This tests collection and recovery. It has no established Step 4 join. A filename-only survey under `~/.pi/agent/sessions`, `~/.claude/projects` and `~/.codex/sessions` matched 61 of 61 Pi held-session UUIDs, 0 of 141 Claude and 0 of 167 Codex by JSONL filename suffix. These are candidate task inputs. Filename matches cannot establish a revision or an experiment conversation. No private history bodies were ingested.
