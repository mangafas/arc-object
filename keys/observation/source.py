import runpy


def observation(id, arc=None, snapshot=None, columns=None, judge="default", **extra):
    if extra or not isinstance(id, str):
        raise ValueError("expected a single attempt id")
    analysis = runpy.run_path("desk/read.py")
    api = runpy.run_path("desk/trace.py") if arc == "step4Spike" else analysis
    meta, conditions, tasks, items = api["read"](arc)
    if meta["status"] != "ok":
        return meta
    analysis["assess"](meta, items, judge)
    if snapshot is not None and meta["snapshot"] != snapshot:
        return dict(status="stale", arc=arc, snapshot=meta["snapshot"])
    item = next((x for x in items if x["id"] == id), None)
    if item is None:
        raise ValueError("unknown attempt in this snapshot")
    record = item["record"]
    task = tasks[record["task"]]
    result = dict(meta, item=item, question=task["prompt"], condition=conditions[record["condition"]])
    if columns is None:
        columns = list(conditions)
    if not isinstance(columns, list) or any(c not in conditions for c in columns):
        raise ValueError("Unknown comparison condition")
    result["input"] = analysis["summary"]([item], False)["input"]
    if meta["kind"] != "study":
        result.update(analysis["peers"](task["slots"], record, columns))
    if meta["kind"] != "historical":
        gap = record.get("gap") or ("No supporting evidence recorded." if not record.get("evidence") else "")
        return dict(result, trace=dict(status="unavailable" if gap else "ok", gap=gap))
    s = dict(meta, attempts=items)
    trace = api["trace"](s, item)
    replay = {
        "rescore": "Local check of stored answer against task reference, no model call ($0)."
                   if trace["scorer"]["available"] else "Blocked. Restore the pinned scorer.",
        "rerun": "Blocked. No authorized budget. A fresh response and the charge are unknown.",
        "case": record["cell"],
        "inputs": {"task": s["task_source"] + "#/tasks/" + str(list(tasks).index(record["task"])),
                   "taskFileSha256": s["task_digest"], "recordSha256": item["sha256"],
                   "model": record["model"], "arm": record["arm"], "handle": record["handle_form"]},
        "requires": ["An isolated copy of the original harness and dependencies",
                     "Reviewed task, working set and backing snapshot or explicit replacements",
                     "Provider access, model revision and approved call, token, time and spend limits"],
        "unknown": ["Exact provider request", "Immutable model revision", "Retries before the saved attempt",
                    "Point-in-time backing fingerprint", "Actual billing"],
    }
    return dict(result, held=len(task["hold"]), trace=trace, replay=replay)
