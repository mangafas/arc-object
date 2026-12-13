import json
import runpy
from pathlib import Path


def evaluation(result):
    # Group existing experiments without modifying the archived schedules.
    arc = result["arc"]
    if result["kind"] == "local":
        return dict(id="local-script", title="Local execution", goal=result["question"])
    path = Path("../universes/evaluations.json")
    definitions = json.loads(path.read_text()) if path.is_file() else {}
    parents = [dict(id=key, title=value["title"], goal=value["goal"])
               for key, value in definitions.items() if arc in value["experiments"]]
    if len(parents) > 1:
        raise ValueError(f"experiment {arc} belongs to more than one evaluation")
    return parents[0] if parents else dict(id=arc, title=result["title"], goal=result["question"])


analysis = runpy.run_path("desk/read.py")
summary, group = analysis["summary"], analysis["group"]
dimensions = ["task", "condition", "repeat", "status", "id"]


def selection(result, conditions, tasks, study, options, query, scope):
    args = dict(options, judge=result.get("judge","default"), contaminated=result.get("contaminated","exclude"), view="selection", snapshot=result["snapshot"], query=query, scope=scope)
    columns = options.pop("columns", list(conditions))
    basis = options.pop("basis", None)
    only = options.pop("tasks", list(tasks))
    pair = [options.pop("baseline", None), options.pop("challenger", None)]
    comparing = pair != [None, None]
    by = options.pop("by", [] if comparing else ["condition"])
    measures = options.pop("measures", ["scheduled", "attempted", "correct", "input"])
    offset, limit = options.pop("offset", 0), options.pop("limit", 50)
    grid = options.pop("grid", False)
    unit = options.pop("unit", "judgement" if study else "attempt" if scope == "failed" else "task")
    where = options.pop("where", {})
    count = options.pop("count", "scheduled")
    if options or type(grid) is not bool or type(offset) is not int or offset < 0 or type(limit) is not int or not 1 <= limit <= 500:
        raise ValueError("Use offset >= 0, limit 1..500 and supported selection fields")
    for values, choices in [(columns, conditions), (by, dimensions), (measures, analysis["UNITS"]), (only, tasks)]:
        if not isinstance(values, list) or any(not isinstance(v,str) or v not in choices for v in values) or len(values) != len(set(values)):
            raise ValueError("Expected distinct names from " + str(list(choices)[:30]))
    if not columns or (basis is not None and basis not in columns):
        raise ValueError("Select at least one condition and a visible basis")
    if comparing and (pair[0] == pair[1] or any(c not in columns for c in pair)):
        raise ValueError("Choose two distinct visible conditions")
    if not isinstance(where, dict) or set(where) - set(dimensions) or count not in ("scheduled","attempted","failed","correct","errors","disagreement"):
        raise ValueError("Narrow a group by its dimensions and count")
    if unit not in ("task","attempt","judgement") or (unit == "judgement") != study:
        raise ValueError("Use judgement for studies, task or attempt otherwise")
    scopes = {"judgement": ["all","review"], "task": ["all","failed","recurring","mixed"], "attempt": ["all","failed"]}
    if scope not in scopes[unit]:
        raise ValueError("Unsupported scope for this unit")
    args.update(unit=unit, columns=columns, by=by, measures=measures)
    tested = [basis] if basis else columns
    counts = dict.fromkeys(scopes[unit], 0)
    entries, questions, findings = [], [], []
    needle = query.strip().casefold()
    only = set(only)
    def matches(item):
        return item and any(needle in str(s).casefold() for s in (item["id"], item["record"].get("cell","")))

    for task, spec in tasks.items():
        if task not in only:
            continue
        slots = spec["slots"]
        shared = [result["title"], result["arc"], task, spec["prompt"], *result["models"]]
        shared_hit = any(needle in s.casefold() for s in shared)
        if unit == "task":
            if not shared_hit and not any(matches(i) for c in columns for i in slots[c].values()):
                continue
            groups = [group(c, slots[c], study) for c in tested]
            flags = dict(all=True, failed=any(g["failed"] for g in groups),
                         recurring=any(g["recurring"] for g in groups),
                         mixed=any(g["failed"] and g["correct"] for g in groups))
            for key in counts:
                counts[key] += flags[key]
            if not flags[scope]:
                continue
        kept = {c:{} for c in columns}
        for c in columns:
            for repeat, item in sorted(slots[c].items()):
                r = item["record"] if item else None
                if unit != "task":
                    if not r or not (shared_hit or matches(item)) or c not in tested:
                        continue
                    if not study and not analysis["attempted"](r):
                        continue
                    hit = r["status"] != "pass" if study else analysis["missed"](r)
                    counts["all"] += 1
                    counts["review" if study else "failed"] += hit
                    if scope != "all" and not hit:
                        continue
                d = dict(task=task, condition=c, repeat=repeat, status=r["status"] if r else "missing",
                         id=item["id"] if item else None)
                if any(d[k] != v for k,v in where.items()):
                    continue
                if not analysis["contributes"](item, count):
                    continue
                kept[c][repeat] = item
                entries.append((d,item))
        if grid and any(kept.values()):
            cells = [group(c, kept[c], study) for c in columns]
            attempts = [a for g in cells for a in g["attempts"] if a]
            first = next((a for a in attempts if analysis["missed"](a)), next(iter(attempts), None))
            q = dict(task=task, question=spec["prompt"], groups=cells, first=first,
                     failed=sum(g["failed"] for g in cells))
            questions.append(q)
            if study:
                for g in cells:
                    findings.extend(dict(task=task, question=q["question"], name=g["name"], a=a)
                                    for a in g["attempts"] if a)

    def values(items):
        totals = summary((i for _,i in items), study)
        row = {m:totals[m] for m in measures}
        unknown = {m:n for m,n in totals["unknown"].items() if m in measures}
        if totals["excluded"]:
            row["excluded"] = totals["excluded"]
        return dict(row, **({"unknown": unknown} if unknown else {}))

    def aggregate(items):
        row = values(items)
        if comparing:
            row["comparison"] = analysis["compare"](items, pair, measures, study)
        return row

    grouped = {}
    for d, item in entries:
        key = tuple(d[k] for k in by)
        grouped.setdefault(key, []).append((d,item))
    rows = []
    for k in list(grouped)[offset:offset+limit]:
        fields = dict(zip(by,k))
        rows.append(dict(fields, **aggregate(grouped[k]), where={**where, **fields}))
    n = len({d["task"] for d,_ in entries})
    predicate = dict(scope=scope, conditions=tested, query=query, where=where, count=count,
                     tasks=args.get("tasks"), columns=columns)
    out = dict(judge=args["judge"], arc=result["arc"], status="ok", snapshot=result["snapshot"], tasks=n, unit=unit,
               predicate=predicate, selection=args, totals=aggregate(entries), rows=rows, groups=len(grouped),
               members=dict(args, grid=False, by=dimensions, offset=0, baseline=None, challenger=None),
               nextOffset=offset+limit if offset+limit < len(grouped) else None)
    if grid:
        if not study:
            questions.sort(key=lambda q: (-q["failed"],q["task"]))
        findings.sort(key=lambda f: f["a"]["status"] == "pass")
        headings = [dict(conditions[c], **summary((i for d,i in entries if d["condition"] == c), study))
                    for c in columns]
        successes = {} if study else dict(analysis["substitutions"](tasks, columns))
        out.update(questions=questions, findings=findings, headings=headings, scopeCounts=counts, successes=successes,
                   statuses=sorted({d["status"] for d,_ in entries}),
                   maxima={m:max((g[m] or 0 for q in questions for g in q["groups"]),default=0) for m in measures})
    return out


def experiment(left=None, right=None, scope=None, query="", arc=None, view=None, snapshot=None, judge="default",
               contaminated="exclude", **extra):
    if view not in (None, "selection") or not isinstance(query,str):
        raise ValueError("Expected a string query and optional view=selection")
    if view == "selection":
        if left is not None or right is not None or scope not in (None,"all","failed","recurring","mixed","review"):
            raise ValueError("Use columns and scope all, failed, recurring, mixed or review")
    elif extra or scope not in (None, "all", "failed", "recurring"):
        raise ValueError("expected left, right, scope (all, failed, recurring) and string query")
    api = runpy.run_path("desk/trace.py") if arc == "step4Spike" else analysis
    result, conditions, tasks, items = api["read"](arc)
    if result["status"] != "ok":
        return result
    analysis["assess"](result, items, judge)
    if contaminated not in ("exclude", "include"):
        raise ValueError("contaminated is exclude (default) or include")
    if contaminated == "include":
        for item in items:
            item["record"]["excluded"] = False
    if snapshot is not None and result["snapshot"] != snapshot:
        return dict(status="stale", arc=arc, snapshot=result["snapshot"])
    result["contaminated"] = contaminated
    study = result["kind"] == "study"
    if view == "selection":
        return selection(result, conditions, tasks, study, extra, query, scope or "all")
    scope = scope or ("failed" if result["kind"] == "historical" else "all")
    if left is None:
        left = next(iter(conditions))
    if right is None:
        right = next((name for name in conditions if name != left), None)
    if left not in conditions or (right is not None and (left == right or right not in conditions)):
        raise ValueError("choose distinct conditions")
    pair = [left] if right is None else [left, right]

    def totals(names):
        return summary((i for task in tasks.values() for name in names for i in task["slots"][name].values()), study)

    all_totals, pair_totals = totals(conditions), totals(pair)
    for condition in conditions.values():
        condition.update(totals([condition["name"]]))
    rows, questions = [], []
    filtered = selection(result, conditions, tasks, study, dict(columns=pair, grid=True, unit="judgement" if study else "task"), query, "all" if study else scope)
    chosen = {q["task"] for q in filtered["questions"]}
    counts = {k:filtered["scopeCounts"].get(k,0) for k in ("all","failed","recurring")}
    missed_questions = pair_misses = 0
    for task, spec in tasks.items():
        groups = {name: group(name, slots, study) for name, slots in spec["slots"].items()}
        failed = sum(g["failed"] for g in groups.values())
        questions.append(dict(task=task, question=spec["prompt"], groups=list(groups.values()),
                              failed=failed, attempted=sum(g["attempted"] for g in groups.values())))
        missed_questions += failed > 0
        selected = [groups[name] for name in pair]
        pair_misses += any(g["failed"] for g in selected)
        if task in chosen:
            rows.append(dict(task=task, question=spec["prompt"], left=groups[left], right=groups.get(right)))
    if not study:
        questions.sort(key=lambda q: (-q["failed"], q["task"]))
        rows.sort(key=lambda x: (-max(x["left"]["failed"], x["right"]["failed"] if x["right"] else 0), x["task"]))
    all_totals.update(questions=len(tasks), missedQuestions=None if study else missed_questions)
    all_totals["percent"] = round(100 * all_totals["correct"] / all_totals["attempted"], 1) if not study and all_totals["attempted"] else None
    pair_totals.update(questions=len(tasks), missedQuestions=None if study else pair_misses)
    visible = [dict(name=name, **summary((i for row in rows for i in tasks[row["task"]]["slots"][name].values()), study))
               for name in pair]
    return dict(result, evaluation=evaluation(result), visible=visible, totals=all_totals, conditions=list(conditions.values()), questions=questions,
                left=left, right=right, scope=scope, scopeCounts=counts, pairTotals=pair_totals, rows=rows)
