import runpy


def observation(id, arc=None, **extra):
    if extra or not isinstance(id, str):
        raise ValueError("expected a single attempt id")
    s = runpy.run_path("evidence/spike.py")["read_spike"]()
    result = {k: v for k, v in s.items() if k not in ("tasks", "attempts")}
    if s["status"] != "ok":
        return result
    item = next((x for x in s["attempts"] if x["id"] == id), None)
    if item is None:
        raise ValueError("unknown attempt in this snapshot")
    record = item["record"]
    task = s["tasks"][record["task"]]
    trace = runpy.run_path("desk/trace.py")["trace"](s, item)
    replay = {
        "rescore": "Local check of stored answer against task reference, no model call ($0)."
                   if trace["scorer"]["available"] else "Blocked. Restore the pinned scorer.",
        "rerun": "Blocked. No authorized budget. A fresh response and the charge are unknown.",
        "case": record["cell"],
        "inputs": {"task": s["task_source"] + "#/tasks/" + str(list(s["tasks"]).index(record["task"])),
                   "taskFileSha256": s["task_digest"], "recordSha256": item["sha256"],
                   "model": record["model"], "arm": record["arm"], "handle": record["handle_form"]},
        "requires": ["An isolated copy of the original harness and dependencies",
                     "Reviewed task, working set and backing snapshot or explicit replacements",
                     "Provider access, model revision and approved call, token, time and spend limits"],
        "unknown": ["Exact provider request", "Immutable model revision", "Retries before the saved attempt",
                    "Point-in-time backing fingerprint", "Actual billing"],
    }
    return dict(result, item=item, question=task["prompt"], held=len(task["hold"]), trace=trace, replay=replay)
