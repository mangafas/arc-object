import runpy
from collections import defaultdict

CONDITIONS = ("P/H2", "C/H2", "T/H2", "C/H1", "C/H3")
REPEATS = (1, 2, 3)


def summary(items, scheduled):
    records = [item["record"] for item in items]
    def total(*fields):
        values = [row.get(field) for row in records for field in fields]
        return sum(values) if records and None not in values else None
    correct = sum(row["correct"] for row in records)
    return dict(scheduled=scheduled, attempted=len(records), correct=correct,
                failed=len(records) - correct, errors=sum(row["error"] is not None for row in records),
                ask_errors=total("ask_errors"), input=total("input_tokens", "cached_tokens", "cache_write_tokens"),
                uncached=total("input_tokens"), output=total("output_tokens"),
                wall_ms=total("wall_ms"), estimated_usd=total("cost_estimate"))


def experiment(left="P/H2", right="C/H2", scope="failed", query="", arc=None, **extra):
    if extra or not isinstance(query, str) or scope not in ("all", "failed", "recurring"):
        raise ValueError("expected left, right, scope (all, failed, recurring) and string query")
    if left == right or left not in CONDITIONS or right not in CONDITIONS:
        raise ValueError("choose two different arm/form conditions")
    s = runpy.run_path("evidence/spike.py")["read_spike"]()
    result = {k: v for k, v in s.items() if k not in ("tasks", "attempts")}
    if s["status"] != "ok":
        return result

    groups = defaultdict(list)
    index = {}
    for item in s["attempts"]:
        row = item["record"]
        condition = row["arm"] + "/" + row["handle_form"]
        if condition not in CONDITIONS or row["run"] not in REPEATS:
            raise ValueError("attempt outside Step 4 schedule")
        groups[condition].append(item)
        index[row["task"], condition, row["run"]] = item

    count = len(s["tasks"]) * len(REPEATS)
    conditions = [dict(name=c, **summary(groups[c], count)) for c in CONDITIONS]
    models = sorted({x["record"]["model"] for x in s["attempts"]})
    title = "Arc object · Step 4"
    rows = []
    for task, spec in s["tasks"].items():
        sides = []
        search = [title, "step4Spike", task, spec["prompt"], *models]
        for c in (left, right):
            attempts = []
            for run in REPEATS:
                item = index.get((task, c, run))
                if item is None:
                    attempts.append(None)
                    continue
                r = item["record"]
                search.extend([item["id"], r["cell"]])
                attempts.append(dict(id=item["id"], run=run, correct=r["correct"], error=r["error"]))
            missed = sum(a is not None and not a["correct"] for a in attempts)
            sides.append(dict(name=c, attempts=attempts, failed=missed, recurring=missed == len(REPEATS)))
        if scope != "all" and not any(side[scope] for side in sides):
            continue
        if query.strip().casefold() not in " ".join(search).casefold():
            continue
        rows.append(dict(task=task, question=spec["prompt"], left=sides[0], right=sides[1]))
    rows.sort(key=lambda x: (-max(x["left"]["failed"], x["right"]["failed"]), x["task"]))
    return dict(result, title=title, models=models, at=max((x["record"]["at"] for x in s["attempts"]), default=None),
                totals=summary(s["attempts"], count * len(CONDITIONS)), conditions=conditions,
                left=left, right=right, scope=scope, rows=rows)
