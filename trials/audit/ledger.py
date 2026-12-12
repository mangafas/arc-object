"""Independent Step 4 ledger v1. Never run archived code or return private messages."""
import hashlib
import json
import math
import os
import sqlite3
from collections import Counter
from contextlib import closing
from pathlib import Path

ROOT = Path(os.environ.get("ARC_SPIKE_ROOT") or "~/code/arc-core/tools/arc-object").expanduser().resolve()
RUNS, TASKS = "results/runs.jsonl", "eval/tasks.json"
PINS = {
    RUNS: "b9cb48ec203c6498c291c4ddaa82639b261ffe75cfb5ad6d559c35aebed2a161",
    TASKS: "7da5078a738de8434202f01411a93e49a3148562f1ca98cdfac1cca01733ec43",
    "src/eval/run.ts": "d79a51b19a1249c3feee301dd6c8dae95c70fe1006def0ce1ed9655fbc02db7c",
    "src/eval/score.ts": "0e9846959040622845b19f12a07e4074b46387d6919c79450c5aa4dcb5a09446",
}
ARCHIVE = "ec9a5122fd31b0b5a08be436e1f73c2ea470d1118a72dc8f8107e672657bc5f1"
CONDITIONS = ["P|H2", "T|H2", "C|H2", "C|H1", "C|H3"]


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def read_ledger(raw, tasks):
    pending = {f"{task}|{arm}|{repeat}" for task in tasks for arm in CONDITIONS for repeat in (1, 2, 3)}
    rows = {}
    for line, b in enumerate(raw.splitlines(), 1):
        r = json.loads(b)
        cell = "|".join([r["task"], r["arm"], r["handle_form"], str(r["run"])])
        require(cell == r["cell"] and cell in pending, f"duplicate or unexpected cell at {line}")
        pending.remove(cell)
        truth = tasks[r["task"]]["answer"]
        # Strict string equality suffices on this slice. No numeric or list tolerance.
        require(truth == r["expected"] and (r["answer"] == truth) is r["correct"], f"score drift at {line}")
        require(r["error"] is None and r["model"] == "openai-codex/gpt-6.1-sol", f"run drift at {line}")
        rows[line] = r
    require(not pending, f"missing {len(pending)} cells")
    return rows


def database(path, digest):
    wal = Path(str(path) + "-wal")
    require(not wal.exists() or not wal.stat().st_size, "live archive")
    digest.update(hashlib.sha256(path.read_bytes()).digest())
    return closing(sqlite3.connect(path.as_uri() + "?immutable=1&mode=ro", uri=True))


def original_records():
    files = {name: (ROOT / name).read_bytes() for name in PINS}
    for name, pin in PINS.items():
        require(hashlib.sha256(files[name]).hexdigest() == pin, f"drift in {name}")
    tasks = {q["id"]: q for q in json.loads(files[TASKS])["tasks"]}
    rows = read_ledger(files[RUNS], tasks)
    digest = hashlib.sha256()
    sessions, responses = set(), set()
    totals, status, cached = Counter(), Counter(), {}
    for line, r in rows.items():
        path = ROOT / "results/storage-step4" / r["cell"].replace("|", "__")
        with database(path.with_suffix(".sqlite"), digest) as db:
            require(db.execute("select json_extract(record,'$.requestId'),status from submissions").fetchall()
                    == [(r["cell"], "done")], f"submission at {line}")
            (sid,), = db.execute("select json_extract(content,'$.sessionId') from document_revisions "
                                 "where json_type(content,'$.sessionId')='text'")
            sessions.add(sid)
            entries = [(i, json.loads(m)) for i, m in db.execute(
                "select id,json_extract(record,'$.model[0]') from entries order by commit_seq")]
        (prompt,) = [m["content"] for _, m in entries if m["role"] == "user"]
        require(prompt.startswith(tasks[r["task"]]["prompt"]), f"prompt at {line}")
        turns = [m for _, m in entries if m["role"] == "assistant"]
        require(len(turns) == r["turns"], f"turns at {line}")
        text = "".join(c["text"] for c in turns[-1]["content"] if c["type"] == "text")
        last = text.rpartition("ANSWER:")[2].strip().splitlines()[0].rstrip(".")
        require(last == r["answer"], f"final text at {line}")
        if turns[0]["usage"]["cacheRead"]:
            cached[line] = turns[0]["usage"]["cacheRead"]
        usage = Counter()
        for m in turns:
            require(m["provider"] + "/" + m["model"] == r["model"] and m["thinkingLevel"] == "high",
                    f"model at {line}")
            responses.add(m["responseId"])
            u = m["usage"]
            require(sum(u[k] for k in ("input", "cacheRead", "cacheWrite", "output")) == u["totalTokens"]
                    and u["cacheWrite"] == 0 and u["reasoning"] <= u["output"], f"units at {line}")
            cost = (2 * u["input"] + .1 * u["cacheRead"] + 10 * u["output"]) / 1e6
            require(not u["cost"]["totalFromProvider"] and math.isclose(u["cost"]["total"], cost),
                    f"price at {line}")
            usage.update({k: u[k] for k in ("input", "cacheRead", "output", "reasoning")})
            usage.update(turns=1, estimated_usd=cost)
        require(usage["input"] == r["input_tokens"] and usage["cacheRead"] == r["cached_tokens"]
                and usage["output"] == r["output_tokens"] and r["cache_write_tokens"] == 0
                and math.isclose(usage["estimated_usd"], r["cost_estimate"]), f"counters at {line}")
        totals.update(usage)
        totals.update(correct=int(last == tasks[r["task"]]["answer"]), wall_ms=r["wall_ms"])
        with database(path.with_suffix(".receipts.sqlite3"), digest) as db:
            asks = [json.loads(s) for s, in db.execute("select receipt from receipts order by seq")]
        counts = Counter(("delivered" if a["askId"].startswith("deliver:") else "model", a["status"])
                         for a in asks)
        status.update(counts)
        require(len(asks) == r["asks"] + r["asks_delivered"] and counts["model", "error"] == r["ask_errors"]
                and sum(n for (kind, _), n in counts.items() if kind == "model") == r["asks"], f"asks at {line}")
        if r["class"] == "adapt" and r["arm"] == "P":
            require(" · source" in dict(entries)[11]["sections"]["representations"]
                    and any(a["key"] == "source" and a["status"] == "ok" for a in asks), f"source at {line}")
            totals["adapt_source_deliveries"] += 1
        if line == 112:
            source, = [c["arguments"]["source"] for c in dict(entries)[24]["content"] if c["type"] == "toolCall"]
            require("sha256:" + hashlib.sha256(source.encode()).hexdigest() == asks[3]["source"]
                    and asks[3]["status"] == "ok" and ":arc" not in source
                    and "where c.session_id in (" in source and all(s in source for s in tasks["adapt-5"]["hold"]),
                    "scope witness")
    require(digest.hexdigest() == ARCHIVE, "archive drift")
    require(len(sessions) == len(rows) and len(responses) == totals["turns"], "reused id")
    return rows, dict(version=1, totals=totals, sessions=len(sessions), responses=len(responses),
                      first_turn_cache_by_line=cached, asks={"/".join(k): n for k, n in status.items()},
                      misses=[i for i, r in rows.items() if not r["correct"]])


if __name__ == "__main__":
    print(json.dumps(original_records()[1], indent=2))
