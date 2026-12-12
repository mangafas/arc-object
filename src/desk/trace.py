"""Read archived Step 4 Pi entries and their receipts, never today's store."""
from contextlib import closing
from hashlib import sha256
import json
import os
import runpy
from pathlib import Path
import sqlite3

ARCHIVE = "ec9a5122fd31b0b5a08be436e1f73c2ea470d1118a72dc8f8107e672657bc5f1"
SCORER = "0e9846959040622845b19f12a07e4074b46387d6919c79450c5aa4dcb5a09446"


def files(root, attempts, selected):
    # The pinned log fixes membership and order. Only hash on drill-down.
    # A partial archive cannot authenticate individual files.
    archive = sha256()
    pair = []
    for item in attempts:
        stem = item["record"]["cell"].replace("|", "__")
        for suffix in (".sqlite", ".receipts.sqlite3"):
            name = "results/storage-step4/" + stem + suffix
            path = root / name
            wal = Path(str(path) + "-wal")
            if wal.exists() and wal.stat().st_size:
                raise ValueError(f"uncheckpointed archive: {name}")
            digest = sha256(path.read_bytes())
            archive.update(digest.digest())
            if item["id"] == selected:
                pair.append({"path": name, "sha256": digest.hexdigest()})
    if archive.hexdigest() != ARCHIVE:
        raise ValueError("storage-step4 archive digest drift")
    return pair


def read_entries(db, record):
    sub, = db.execute("select record from submissions").fetchall()
    submission = json.loads(sub[0])
    if submission["requestId"] != record["cell"] or submission["status"] != "done":
        raise ValueError("archived submission mismatch")
    entries = db.execute("select id,record from entries where conversation_id=? order by commit_seq",
                         (submission["conversationId"],))
    messages = [(i, m) for i, row in entries for m in json.loads(row).get("model", [])]
    turns = [(i, m) for i, m in messages if m["role"] == "assistant"]
    if (len(turns) != record["turns"] or turns[-1][0] != submission["answer"]
            or any(m["provider"] + "/" + m["model"] != record["model"] for _, m in turns)
            or sum(m["usage"]["input"] for _, m in turns) != record["input_tokens"]):
        raise ValueError("archived model or usage mismatch")
    system = next(m for _, m in messages if m["role"] == "system")
    prompt = next((m["content"] for _, m in messages if m["role"] == "user"), None)
    shown = system["sections"].get("working_set", "").splitlines()
    keys = {key for line in shown if line.startswith("session-") and ": " in line
            for key in line.split(": ", 1)[1].split()}
    result = {"shownKeys": sorted(keys), "tools": [t["name"] for t in system.get("toolsAdded", [])],
              "promptSha256": sha256(prompt.encode()).hexdigest() if isinstance(prompt, str) else None,
              "requestId": submission["requestId"], "answerEntry": submission["answer"],
              "thinkingLevel": turns[-1][1].get("thinkingLevel"),
              "toolEntries": [i for i, m in messages if m["role"] == "toolResult"],
              "delivered": None, "gap": "Full tool returns and private context withheld."}
    # Only these deliveries and final texts were reviewed for display.
    if record["arm"] == "P" and record["class"] == "adapt":
        (i, sections), = [(i, m["sections"]) for i, m in messages if m["role"] == "system"]
        result.update(systemEntry=i, delivered=sections["representations"],
                      instruction=sections["arcs"].splitlines()[-2],
                      final="".join(c["text"] for c in turns[-1][1]["content"] if c["type"] == "text"),
                      gap="Pi entries show delivered context. A provider wire capture is unavailable.")
    return result


def trace(snapshot, item):
    root = Path(os.environ.get("ARC_SPIKE_ROOT") or "~/code/arc-core/tools/arc-object").expanduser()
    score = {"path": "src/eval/score.ts", "sha256": SCORER, "available": False,
             "method": "Last ANSWER: line, cleaned exact match, comma components or numeric difference < 1e-9."}
    try:
        score["available"] = sha256((root / score["path"]).read_bytes()).hexdigest() == SCORER
    except OSError:
        pass
    try:
        if snapshot["status"] != "ok":
            raise ValueError("unverified run log")
        log, receipts = files(root, snapshot["attempts"], item["id"])

        def connect(file):
            uri = (root / file["path"]).resolve().as_uri()
            return closing(sqlite3.connect(uri + "?mode=ro&immutable=1", uri=True))

        record = item["record"]
        with connect(log) as db:
            result = read_entries(db, record)
        with connect(receipts) as db:
            rows = [(seq, json.loads(r)) for seq, r in db.execute("select seq,receipt from receipts order by seq")]
        if len(rows) != record["asks"] + record["asks_delivered"]:
            raise ValueError("receipt count mismatch")
        result["asks"] = [dict(seq=seq, key=r["key"], status=r["status"], source=r["source"],
                               delivery=r["askId"].startswith("deliver:"), variant=r.get("variant", False))
                          for seq, r in rows[:30]]
        return dict(result, status="ok", log=log, receipts=receipts, scorer=score, askCount=len(rows))
    except OSError:
        return {"status": "unavailable", "scorer": score,
                "gap": "Cannot verify the complete results/storage-step4 archive. Only the run log and task definition are confirmed."}
    except (sqlite3.Error, ValueError, KeyError, IndexError, StopIteration) as exc:
        return {"status": "unavailable", "gap": str(exc), "scorer": score}


# The verified Step 4 schedule and names in the condition guide.
CONDITIONS = {
    "P/H2": ("Information supplied up front", "The model received precomputed results and a list of available information. It had no tools."),
    "C/H2": ("Model could run code", "The model could write a script to look up information and combine results."),
    "T/H2": ("Model could ask directly", "The model could request each piece of information directly."),
    "C/H1": ("Code with IDs only", "The model could run a script. It initially saw only the IDs of the items."),
    "C/H3": ("Code with a key guide", "The model could run a script. Each key came with a short description."),
}


def read(arc):
    s = runpy.run_path("evidence/spike.py")["read_spike"]()
    meta = {k: v for k, v in s.items() if k not in ("tasks", "attempts")}
    meta.update(arc=arc, kind="historical", title="Arc object · Step 4",
                question="How did the way we gave the model information affect its answers?")
    if s["status"] != "ok":
        return meta, {}, {}, []

    conditions = {name: dict(name=name, label=label, description=description)
                  for name, (label, description) in CONDITIONS.items()}
    tasks = s["tasks"]
    for task in tasks.values():
        task["slots"] = {name: dict.fromkeys(range(1, 4)) for name in conditions}
    for item in s["attempts"]:
        r = item["record"]
        name = r["arm"] + "/" + r["handle_form"]
        slots = tasks[r["task"]]["slots"]
        if name not in slots or r["run"] not in slots[name]:
            raise ValueError("attempt outside Step 4 schedule")
        slots[name][r["run"]] = item
        # Only the explicit abstentions in the reviewed log. Keep the recorded score.
        abstained = (r["answer"] or "").casefold() in (
            "unknown", "cannot determine", "cannot be determined", "cannot be determined from the provided data")
        r.update(condition=name, status="error" if r["error"] else "correct" if r["correct"]
                 else "abstained" if abstained else "incorrect")

    count = len(tasks) * len(conditions) * 3
    complete = len(s["attempts"]) == count
    explanation = (f"The model answered the same {len(tasks)} questions three times in each of "
                   f"{len(conditions)} conditions. We checked each answer against a reference answer."
                   if complete else f"We scheduled three attempts per question under each of {len(conditions)} conditions.")
    meta.update(snapshot=":".join((meta["importer"], meta["digest"], meta["task_digest"])),
                state="completed" if complete else "incomplete",
                models=sorted({x["record"]["model"] for x in s["attempts"]}),
                at=max((x["record"]["at"] for x in s["attempts"]), default=None),
                explanation=explanation)
    return meta, conditions, tasks, s["attempts"]
