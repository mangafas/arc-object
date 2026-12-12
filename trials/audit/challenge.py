"""Offline negative controls for the historical slice. Run from the repository root."""
import json
import math
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

from ledger import CONDITIONS, ROOT, RUNS, TASKS, original_records, read_ledger


def judge(rows, claim):
    """One narrow question: what reference count does adapt-1 use, in characters?"""
    answer = claim.get("answer") == "1635" and claim.get("unit") == "characters"
    row = rows.get(claim.get("line"), {})
    evidence = row.get("task") == "adapt-1" and row.get("expected") == claim.get("answer")
    return answer, evidence


class Controls(unittest.TestCase):
    def test_ledger(self):
        lines = []
        for arm in CONDITIONS:
            for run in (1, 2, 3):
                a, h = arm.split("|")
                lines.append(json.dumps(dict(task="t", arm=a, handle_form=h, run=run, cell=f"t|{arm}|{run}",
                    expected="4", answer="3" if run == 1 else "4", correct=run != 1, error=None,
                    model="openai-codex/gpt-6.1-sol")))
        rows = read_ledger("\n".join(lines), {"t": {"answer": "4"}})
        self.assertEqual(sum(r["correct"] for r in rows.values()), 10)
        self.assertEqual(len(rows), 15)

    def test_citation(self):
        rows = {91: dict(task="adapt-1", expected="1635"), 1: dict(task="lookup-1", expected="45")}
        hit = dict(answer="1635", unit="characters", line=91)
        miss = dict(hit, line=1)
        for order in ([hit, miss], [miss, hit]):
            for label, claim in zip(["A", "B"], order):
                self.assertEqual(judge(rows, dict(claim, label=label)), (True, claim == hit))
        self.assertEqual(judge(rows, dict(hit, unit="tokens")), (False, True))
        self.assertEqual(judge(rows, dict(hit, answer="35555")), (False, False))
        self.assertEqual(judge(rows, dict(answer="The evidence conclusively confirms the estimate.")),
                         (False, False))

    def test_sources_and_desk(self):
        rows, summary = original_records()
        self.assertEqual((len(rows), summary["totals"]["correct"]), (360, 344))
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            env = dict(os.environ, ARC_DATA_DIR=str(root / "home"), ARC_SPIKE_ROOT=str(root))

            def run(*args):
                return subprocess.run(args, env=env, capture_output=True, check=True).stdout

            config = root / "desk.json"
            config.write_bytes(run("node", "trials/desk/home.ts"))
            run("bin/arc", "sync", str(config))

            def ask(**args):
                return json.loads(run("bin/arc", "ask", "step4Spike", "experiment", json.dumps(args)))

            tasks, log = root / TASKS, root / RUNS
            for path in (tasks, log):
                path.parent.mkdir()
                path.write_bytes((ROOT / path.relative_to(root)).read_bytes())
            spec = {t["id"]: t for t in json.loads(tasks.read_bytes())["tasks"]}
            raw = log.read_bytes()
            initial = ask()
            self.assertEqual(initial["status"], "ok")
            self.assertEqual(initial["totals"]["correct"], summary["totals"]["correct"])
            for group in initial["conditions"]:
                rr = [r for r in rows.values() if r["arm"] + "/" + r["handle_form"] == group["name"]]
                self.assertEqual(group["scheduled"], 72)
                self.assertEqual(group["attempted"], len(rr))
                self.assertEqual(group["correct"], sum(r["correct"] for r in rr))
                self.assertEqual(group["input"], sum(r["input_tokens"] + r["cached_tokens"] for r in rr))
                self.assertEqual(group["uncached"], sum(r["input_tokens"] for r in rr))
                self.assertEqual(group["output"], sum(r["output_tokens"] for r in rr))
                self.assertEqual(group["wall_ms"], sum(r["wall_ms"] for r in rr))
                self.assertTrue(math.isclose(group["estimated_usd"], sum(r["cost_estimate"] for r in rr)))
            reverse = ask(left="C/H2", right="P/H2")
            self.assertEqual(reverse["rows"], [dict(r, left=r["right"], right=r["left"]) for r in initial["rows"]])
            self.assertEqual(ask(), initial)

            lines = raw.splitlines(keepends=True)
            changed = lambda **fields: raw.replace(lines[90], json.dumps(dict(rows[91], **fields)).encode() + b"\n")
            for fault, content in [
                ("duplicate", raw + lines[0]),
                ("missing", raw.replace(lines[90], b"")),
                ("score drift", changed(answer="1635")),
                ("seconds in wall_ms", changed(wall_ms=rows[91]["wall_ms"] / 1000)),
            ]:
                with self.subTest(fault=fault):
                    log.write_bytes(content)
                    result = ask()
                    self.assertEqual(result["status"], "drift")
                    self.assertNotIn("totals", result)
                    if fault != "seconds in wall_ms":
                        with self.assertRaisesRegex(ValueError, fault):
                            read_ledger(content, spec)
            log.write_bytes(raw)
            tasks.write_bytes(tasks.read_bytes().replace(b'"1635"', b'"1636"'))
            self.assertEqual(ask()["status"], "drift")
            tasks.write_bytes((ROOT / TASKS).read_bytes())
            self.assertEqual(ask(), initial)
            self.assertEqual(original_records()[1], summary)


if __name__ == "__main__":
    unittest.main()
