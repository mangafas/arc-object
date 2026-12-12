import runpy


def attempted(record):
    return record["status"] not in ("missing", "pending", "inconclusive", "blocked", "unknown")


def missed(record):
    return record["correct"] is False or record["status"] in ("fail", "error", "incorrect")


def summary(groups, study):
    slots = [item for group in groups for item in group.values()]
    records = [item["record"] for item in slots if item and attempted(item["record"])]

    def total(*fields):
        values = [row.get(field) for row in records for field in fields]
        return sum(values) if records and None not in values else None

    return dict(scheduled=len(slots), attempted=len(records),
                correct=None if study else sum(r["correct"] is True for r in records),
                failed=None if study else sum(map(missed, records)),
                errors=sum(r["status"] == "error" for r in records),
                ask_errors=total("ask_errors"), input=total("input_tokens", "cached_tokens", "cache_write_tokens"),
                uncached=total("input_tokens"), output=total("output_tokens"),
                wall_ms=total("wall_ms"), estimated_usd=total("cost_estimate"))


def group(name, slots):
    attempts = []
    records = []
    for run, item in sorted(slots.items()):
        if item is None:
            attempts.append(None)
            continue
        r = item["record"]
        records.append(r)
        attempts.append(dict(id=item["id"], run=run, correct=r["correct"], error=r["error"], status=r["status"]))
    failed = sum(map(missed, records))
    return dict(name=name, attempts=attempts, failed=failed, attempted=sum(map(attempted, records)),
                recurring=len(slots) > 1 and failed == len(slots))


def experiment(left=None, right=None, scope=None, query="", arc=None, **extra):
    if extra or not isinstance(query, str) or scope not in (None, "all", "failed", "recurring"):
        raise ValueError("expected left, right, scope (all, failed, recurring) and string query")
    reader = "desk/trace.py" if arc == "step4Spike" else "desk/read.py"
    result, conditions, tasks, _ = runpy.run_path(reader)["read"](arc)
    if result["status"] != "ok":
        return result
    study = result["kind"] == "study"
    scope = scope or ("failed" if result["kind"] == "historical" else "all")
    if left is None:
        left = next(iter(conditions))
    if right is None:
        right = next((name for name in conditions if name != left), None)
    if left not in conditions or (right is not None and (left == right or right not in conditions)):
        raise ValueError("choose distinct conditions")
    pair = [left] if right is None else [left, right]

    def totals(names):
        groups = [task["slots"][name] for task in tasks.values() for name in names]
        return summary(groups, study)

    all_totals, pair_totals = totals(conditions), totals(pair)
    for condition in conditions.values():
        condition.update(totals([condition["name"]]))
    rows, questions = [], []
    counts = dict(all=0, failed=0, recurring=0)
    missed_questions = pair_misses = 0
    for task, spec in tasks.items():
        groups = {name: group(name, slots) for name, slots in spec["slots"].items()}
        failed = sum(g["failed"] for g in groups.values())
        questions.append(dict(task=task, question=spec["prompt"], groups=list(groups.values()),
                              failed=failed, attempted=sum(g["attempted"] for g in groups.values())))
        missed_questions += failed > 0
        selected = [groups[name] for name in pair]
        flags = dict(all=True, failed=any(g["failed"] for g in selected),
                     recurring=any(g["recurring"] for g in selected))
        pair_misses += flags["failed"]
        search = [result["title"], arc, task, spec["prompt"], *result["models"]]
        for name in pair:
            for item in spec["slots"][name].values():
                if item:
                    search.extend([item["id"], item["record"].get("cell", "")])
        if query.strip().casefold() not in " ".join(search).casefold():
            continue
        for key in counts:
            counts[key] += flags[key]
        if flags[scope]:
            rows.append(dict(task=task, question=spec["prompt"], left=groups[left], right=groups.get(right)))
    if not study:
        questions.sort(key=lambda q: (-q["failed"], q["task"]))
        rows.sort(key=lambda x: (-max(x["left"]["failed"], x["right"]["failed"] if x["right"] else 0), x["task"]))
    all_totals.update(questions=len(tasks), missedQuestions=None if study else missed_questions)
    pair_totals.update(questions=len(tasks), missedQuestions=None if study else pair_misses)
    visible = [dict(name=name, **summary([tasks[row["task"]]["slots"][name] for row in rows], study))
               for name in pair]
    return dict(result, visible=visible, totals=all_totals, conditions=list(conditions.values()), questions=questions,
                left=left, right=right, scope=scope, scopeCounts=counts, pairTotals=pair_totals, rows=rows)
