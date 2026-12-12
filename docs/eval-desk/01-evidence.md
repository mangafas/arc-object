# 01 · Recover the evidence

Find the smallest set of historical sources from which another person can reproduce a published observation. Work locally and read-only against originals. Start in ~/code/arc-core/tools/arc-object. Read RESULTS.md as a claim to check.

## Build the first import

- Inspect eval/tasks.json, eval/reference.py, results/runs.jsonl, runs-loop1.jsonl, pilot.jsonl, receipts.jsonl and derived facts. Establish which files belong together from actual identifiers and generating code. The current main file has 360 lines, loop one has 84 and receipts has 40. Never join by proximity alone.
- Recompute the denominator, correct count, distinct tasks and cells, attempts per cell, errors and inconsistent outcomes. Compare with the reported 344/360 and explain any disagreement. Pick a failed cell and trace each attempt to its original answer, expected value and scoring method when available.
- Keep a stable source identity, content digest, record locator, importer version and original units. Distinguish a repeated attempt from a duplicate import. Preserve missing, conflicting and malformed observations with reasons. Changing an original must flag drift and preserve the interpretation of prior runs.
- Point to existing data. Index only what is needed for discovery and joins. Keep captured observations, derived metrics and authored claims separately identifiable. A historical ask and an ask made while inspecting it are different events. Do not invent receipts, costs, model versions or traces.
- Write a source inventory with trust, access, coverage, duplication and gaps. Next inspect ~/code/arc-projects/credit-portfolio-group/desk/{PROGRESS.md,cleanroom,golden} and trials/energy/results.json. These test blind reconstruction and qualitative traces. Survey earlier arc-context, Claude, Pi and Codex histories for attributable experiments. Bring in relevant records selectively and redact private contents before model use. Keep source inventories out of blind sessions.

## Return

Provide a repeatable import or backing adapter, a minimal fixture and an independent reconciliation command that reads original records without desk keys. Include the verified answers for the coordinator separately from the author packet. Test repeated ingestion, a changed line, missing source, duplicate attempts, malformed input and a run with no token counters. Show one fact, one interpretation and one unsupported claim from the same experiment. No paid calls.
