"""Read-only Arc projection. A committed snapshot always contains the entire schedule."""
from contextlib import closing
import fcntl
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import sqlite3


HERE = Path(__file__).resolve().parent
ROOT = Path(os.environ["ARC_DATA_DIR"]).resolve() / "runs"
PROVIDER = ROOT / "provider.sqlite"
PIN = "26d43bd79de6292cc6269228dd999cdc613e738c965503888c3a5c8b012fed4b"


def missing():
    try:
        if sha256((HERE / "provider.py").read_bytes()).hexdigest() == PIN:
            return []
    except OSError:
        pass
    return ["Restore the reviewed local provider and scorer."]


def digest(value):
    return sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def directory(id):
    if not isinstance(id, str) or not re.fullmatch("[a-zA-Z0-9_-]{1,64}", id):
        raise ValueError("Expected an operation id of 1–64 ASCII letters, digits, hyphens or underscores")
    # Also distinguish ids on case-insensitive volumes.
    return ROOT / digest(id)


def preview(max_calls=4, timeout=2000, pause=False):
    tasks = [dict(id="add-1", question="What is 2 + 3?", numbers=[2, 3], reference="5"),
             dict(id="add-2", question="What is 7 + 0?", numbers=[7, 0], reference="7")]
    versions = dict(tasks="addition/1", provider="scripted/1", scorer="exact-text/1", harness="local/1",
                    source="src/runs/provider.py", sha256=PIN)
    return dict(title="Local arithmetic check", question="Do the scripted answers match the totals?",
                hypothesis="Adding both numbers should match more totals than copying the first one.",
                tasks=tasks, conditions=["First number", "Sum"], repetitions=1, versions=versions,
                conditionDescriptions={"First number": "Copy the first number in the question.",
                                       "Sum": "Add both numbers in the question."},
                provider="scripted", model=None, seed=None, tools=[], keys=[], workingSet=[],
                backing="Inline numbers in each task", maxCalls=max_calls, maxSpend=0, currency="USD",
                concurrency=1, retries=0, timeoutMs=timeout, pauseAfterOne=pause,
                missing=missing(), differences=["Two local addition questions replace the historical tasks.",
                                         "Scripted answers use no model, tools or historical data."],
                saved=["Plan and inputs", "Provider calls and outputs", "Scores, errors and run history"])


def provider_record(attempt):
    if not PROVIDER.exists():
        return None
    with closing(sqlite3.connect(PROVIDER.as_uri() + "?mode=ro", uri=True)) as db:
        db.row_factory = sqlite3.Row
        if not db.execute("select 1 from sqlite_master where name='calls'").fetchone():
            return None
        row = db.execute("select * from calls where id=?", (attempt,)).fetchone()
        return dict(row) if row else None


def worker_alive(folder):
    # The detached worker inherits this exclusive lock. A crash releases it even after PID reuse.
    with (folder / "worker.lock").open("rb") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_SH | fcntl.LOCK_NB)
        except BlockingIOError:
            return True
        return False


def load(folder):
    run = json.loads((folder / "state.json").read_text())
    if run["state"] in ("accepted", "running") and not worker_alive(folder):
        # The worker may have completed between the snapshot and the lock check.
        run = json.loads((folder / "state.json").read_text())
        if run["state"] in ("accepted", "running") and not worker_alive(folder):
            run["state"] = "unknown" if run.get("inFlight") else "interrupted"
    if run["kind"] == "local":
        active = run.get("inFlight")
        if active:
            try:
                logged = provider_record(active)
            except sqlite3.Error:
                logged = None
            run["calls"] = run["completed"] + 1 if logged else None
        for slot in run["attempts"]:
            if active == slot["id"] and run["state"] == "unknown":
                slot.update(status="inconclusive", error="Worker stopped during dispatch. Reconcile before resuming.")
    return run


def summary(run):
    return {k: run[k] for k in ("id", "kind", "at", "state", "scheduled", "completed", "errors", "calls",
                               "error", "attempt", "cancelRequested", "workerPid", "inFlight") if k in run}


def read_run(id):
    try:
        run = load(directory(id))
        run["snapshot"] = digest(run)
        return run
    except FileNotFoundError:
        raise ValueError("Unknown operation id") from None


def inspect_run(id=None):
    if id is not None:
        return read_run(id)
    runs = [summary(load(path.parent)) for path in ROOT.glob("*/state.json")]
    return dict(preview=preview(), runs=sorted(runs, key=lambda r: r["at"], reverse=True))
