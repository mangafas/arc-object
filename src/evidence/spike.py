"""Read one version of Step 4 in place. No trace, receipt or cost inference."""
from hashlib import sha256
import json
import os
from pathlib import Path


RUNS = "results/runs.jsonl"
TASKS = "eval/tasks.json"
PINNED = {
    RUNS: "b9cb48ec203c6498c291c4ddaa82639b261ffe75cfb5ad6d559c35aebed2a161",
    TASKS: "7da5078a738de8434202f01411a93e49a3148562f1ca98cdfac1cca01733ec43",
}


def _decode(raw):
    value = json.loads(raw)
    # Reject non-finite floats before a code key tries to serialize its result.
    json.dumps(value, allow_nan=False)
    if not isinstance(value, dict):
        raise ValueError("expected an object")
    return value


def _tasks(raw, issues):
    try:
        rows = _decode(raw).get("tasks")
        if not isinstance(rows, list):
            raise ValueError("expected tasks array")
    except ValueError as error:
        issues.append(f"{TASKS}: {error}")
        return {}

    tasks = {}
    seen = set()
    for index, row in enumerate(rows):
        ident = row.get("id") if isinstance(row, dict) else None
        if not isinstance(ident, str) or not ident or not isinstance(row.get("answer"), str):
            issues.append(f"{TASKS}#/tasks/{index}: missing task id or answer")
        elif ident in seen:
            issues.append(f"{TASKS}#/tasks/{index}: ambiguous task {ident}")
            tasks.pop(ident, None)
        else:
            tasks[ident] = row
            seen.add(ident)
    return tasks


def _attempts(raw, tasks):
    seen = {}
    for line, data in enumerate(raw.splitlines(), 1):
        digest = sha256(data).hexdigest()
        issues = []
        item = {"line": line, "sha256": digest, "id": f"spike-{line}-{digest[:16]}",
                "record": None, "issues": issues}
        try:
            row = _decode(data)
        except ValueError as error:
            issues.append(str(error))
            yield item
            continue

        item["record"] = row
        task = row.get("task")
        parts = [task, row.get("arm"), row.get("handle_form")]
        run = row.get("run")
        if not all(isinstance(x, str) and x and "|" not in x for x in parts) or type(run) is not int or run < 1:
            issues.append("invalid task, arm, handle_form or run")
        else:
            cell = "|".join(parts + [str(run)])
            if row.get("cell") != cell:
                issues.append("cell disagrees with attempt fields")
            if cell in seen:
                prior = seen[cell]
                kind = "duplicate" if prior["record"] == row else "conflicting"
                issues.append(f"{kind} attempt at line {prior['line']}")
            else:
                seen[cell] = item
            if task not in tasks:
                issues.append("no unambiguous task definition")
            elif row.get("expected") != tasks[task]["answer"]:
                issues.append("expected disagrees with task answer")

        if type(row.get("correct")) is not bool:
            issues.append("missing or invalid correctness")
        if "answer" not in row or (row["answer"] is not None and not isinstance(row["answer"], str)):
            issues.append("missing or invalid answer")
        yield item


def read_spike(root=None, *, pinned=PINNED):
    """Return raw records plus provenance. Aggregate only an 'ok' snapshot."""
    root = Path(root or os.environ.get("ARC_SPIKE_ROOT") or "~/code/arc-core/tools/arc-object").expanduser()
    issues = []
    files, digests = {}, {}
    for name in (RUNS, TASKS):
        try:
            data = (root / name).read_bytes()
        except OSError as error:
            issues.append(f"{name}: {error.strerror}")
            continue
        files[name] = data
        digests[name] = sha256(data).hexdigest()
        if digests[name] != pinned[name]:
            issues.append(f"{name}: digest drift from {pinned[name]}")

    status = "unavailable" if len(files) < 2 else "drift" if issues else "ok"
    tasks = _tasks(files[TASKS], issues) if TASKS in files else {}
    attempts = list(_attempts(files.get(RUNS, b""), tasks))
    for item in attempts:
        issues.extend(f"{RUNS}:{item['line']}: {reason}" for reason in item["issues"])
    if status == "ok" and issues:
        status = "invalid"
    return {"source": RUNS, "digest": digests.get(RUNS), "task_source": TASKS,
            "task_digest": digests.get(TASKS), "importer": "spike/1", "status": status,
            "issues": issues, "tasks": tasks, "attempts": attempts}
