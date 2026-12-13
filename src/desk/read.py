"""Read a schedule and measure its slots for experiment and observation. No execution."""
import json
import re
import runpy
from hashlib import sha256
from pathlib import Path


def read(arc):
    if not isinstance(arc, str) or not re.fullmatch(r"[A-Za-z0-9._-]+", arc):
        raise ValueError("invalid experiment id")
    if arc.startswith("trial."):
        reader = "runs/read.py" if Path("runs/read.py").exists() else "desk/workbench.py"
        data = runpy.run_path(reader)["read_run"](arc.removeprefix("trial."))
        if data.get("kind", "local") != "local":
            raise ValueError("expected a local experiment")
        kind = "local"
        snapshot = data["snapshot"]
        source = "Local run " + arc.removeprefix("trial.")
        explanation = "A local script produced the answers. This checks the run process and tells us nothing about model performance."
    elif (Path("../universes/evaluations") / f"{arc}.json").is_file():
        kind = "evaluation"
        source = f"universes/evaluations/{arc}.json"
        data = runpy.run_path("desk/evaluations.py")["project"](arc, Path("..") / source)
        snapshot = data["snapshot"]
        explanation = data["explanation"]
    else:
        source = f"universes/study/{arc}.json"
        raw = (Path("..") / source).read_bytes()
        data = json.loads(raw)
        snapshot = sha256(raw).hexdigest()
        kind = "study"
        explanation = "These checks describe the desk in this version. Human comprehension remains unverified."
    plan = data.get("plan", data)
    meta = dict(arc=arc, kind=kind, state=data["state"], snapshot=snapshot, source=source, status="ok",
                title=plan["title"], question=plan["question"], at=data.get("at"), models=data.get("models", []),
                version=data.get("version"), outcome=data.get("outcome"),
                explanation=data.get("explanation", explanation))
    meta.update(archivedScorer=plan.get("versions",{}).get("sha256"),planId=data.get("planId"), rerunnable=kind == "evaluation" and data.get("rerunnable",False))
    if kind == "study":
        meta["inputSnapshot"] = data.get("snapshot")
    conditions = {name: dict(name=name, label=name, description=plan.get("conditionDescriptions", {}).get(name, ""))
                  for name in plan["conditions"]}
    if not conditions or len(conditions) != len(plan["conditions"]):
        raise ValueError("expected distinct conditions")
    tasks, items, seen = {}, [], set()
    for slot in data["attempts"]:
        ident, run = slot["id"], slot["run"]
        if not isinstance(ident, str) or not ident or ident in seen or type(run) is not int or run < 1:
            raise ValueError("expected distinct observation ids and positive repeat numbers")
        seen.add(ident)
        task = tasks.setdefault(slot["task"], dict(prompt=slot["question"], slots={name: {} for name in conditions}))
        slots = task["slots"].get(slot["condition"])
        if slots is None or run in slots or task["prompt"] != slot["question"]:
            raise ValueError("unknown condition, duplicate slot or conflicting question")
        status = slot["status"]
        if kind == "study" and slot.get("version", meta["version"]) != meta["version"]:
            raise ValueError("each study version needs its own experiment")
        correct = {"correct": True, "incorrect": False, "abstained": False, "partial": False, "invalid": False}.get(status) if kind != "study" else None
        record = dict(slot, correct=correct, excluded=bool(slot.get("contaminated")), answer=slot.get("answer"), expected=slot.get("reference"),
                      error=slot.get("error"), wall_ms=slot.get("wallMs"), at=slot.get("ended"))
        item = dict(id=ident, record=record)
        items.append(item)
        slots[run] = item
    if kind == "local":
        meta["explanation"] = (f"The run schedules {len(items)} attempts across {len(tasks)} questions "
                               f"and {len(conditions)} conditions. " + meta["explanation"])
    if len(items) != data.get("scheduled", len(items)):
        raise ValueError("incomplete schedule")
    return meta, conditions, tasks, items


def attempted(record):
    return record["status"] not in ("missing", "pending", "inconclusive", "blocked", "unknown")


def missed(record):
    return record["correct"] is False or record["status"] in ("fail", "error", "incorrect")


def contributes(item, count):
    if count == "scheduled":
        return True
    if count == "disagreement":
        return bool(item and item["record"].get("disagreement"))
    if count == "excluded":
        return bool(item and item["record"].get("excluded") and attempted(item["record"]))
    if not item or not attempted(item["record"]) or item["record"].get("excluded"):
        return False
    r = item["record"]
    return {"attempted": True, "correct": r["correct"] is True,
            "failed": missed(r), "errors": r["status"] == "error"}[count]


def summary(slots, study):
    slots = list(slots)
    records = [item["record"] for item in slots if contributes(item, "attempted")]
    unknown = {}

    def total(*fields, measure=None):
        values = [row.get(field) for row in records for field in fields]
        missing = sum(any(type(row.get(f)) not in (int, float) for f in fields) for row in records)
        if missing and measure:
            unknown[measure] = missing
        return sum(values) if records and not missing else None

    possible = [None if not item else 0 if contributes(item, "excluded") else item["record"].get("possible") for item in slots]
    return dict(disagreement=sum(contributes(i, "disagreement") for i in slots), scheduled=len(slots), attempted=len(records),
                excluded=sum(contributes(i, "excluded") for i in slots),
                opening_input=total("opening_input", measure="opening_input"),
                points=total("points", measure="points"), possible=sum(possible) if possible and None not in possible else None,
                requests=total("requests", measure="requests"), asks=total("asks", measure="asks"),
                correct=None if study else sum(contributes(i, "correct") for i in slots),
                failed=None if study else sum(contributes(i, "failed") for i in slots),
                errors=sum(contributes(i, "errors") for i in slots),
                ask_errors=total("ask_errors", measure="ask_errors"),
                input=total("input_tokens", "cached_tokens", "cache_write_tokens", measure="input"),
                uncached=total("input_tokens", measure="uncached"), output=total("output_tokens", measure="output"),
                wall_ms=total("wall_ms", measure="wall_ms"), estimated_usd=total("cost_estimate", measure="estimated_usd"),
                unknown=unknown)


def group(name, slots, study):
    attempts = []
    for run, item in sorted(slots.items()):
        if item is None:
            attempts.append(None)
            continue
        r = item["record"]
        attempts.append(dict(id=item["id"], run=run, correct=r["correct"], error=r["error"], status=r["status"], cell=r.get("cell"),
                             integrity=r.get("integrity"), excluded=bool(r.get("excluded"))))
    values = summary(slots.values(), study)
    failed = values["failed"] if not study else sum(contributes(i, "failed") for i in slots.values())
    return dict(values, name=name, attempts=attempts, failed=failed,
                recurring=len(slots) > 1 and failed == len(slots))


UNITS = dict(excluded="attempts", disagreement="attempts", scheduled="slots", attempted="attempts", correct="matches", failed="misses",
             errors="execution errors", points="points", possible="points", requests="requests",
             asks="asks", ask_errors="ask errors", opening_input="tokens", input="tokens",
             uncached="tokens", output="tokens", wall_ms="ms", estimated_usd="USD")


def successes(slots, columns):
    """First match in display order for each repeat and for the task."""
    matches = {}
    for name in columns:
        for run, item in sorted(slots[name].items()):
            if item and item["record"]["correct"] is True:
                match = dict(id=item["id"], condition=name, repeat=run)
                matches.setdefault(run, match)
                matches.setdefault(None, match)
    return matches


def substitutions(tasks, columns):
    for spec in tasks.values():
        slots = spec["slots"]
        misses = [i for repeats in slots.values() for i in repeats.values() if i and missed(i["record"])]
        if misses:
            # Inspectors can stay pinned outside the current selection.
            matches = successes(slots, columns) or successes(slots, slots)
            for item in misses:
                yield item["id"], matches.get(item["record"]["run"], matches.get(None))


def peers(slots, record, columns):
    same = []
    for name in columns:
        if name != record["condition"]:
            item = slots[name].get(record["run"])
            peer = dict(id=item["id"], status=item["record"]["status"]) if item else None
            same.append(dict(name=name, peer=peer))
    matches = successes(slots, columns) if missed(record) else {}
    return dict(counterparts=same, success=matches.get(record["run"], matches.get(None)))


def compare(entries, pair, measures, study):
    sides = [[(d, item) for d, item in entries if d["condition"] == name] for name in pair]
    totals = [summary((i for _, i in side), study) for side in sides]
    exposure = [{(d["task"], d["repeat"]) for d, _ in side} for side in sides]
    problem = None
    if any(not t["scheduled"] or t["attempted"] != t["scheduled"] for t in totals):
        problem = "missing slots"
    elif exposure[0] != exposure[1]:
        problem = "unequal exposure"
    result = {}
    for m in measures:
        a, b = (t[m] for t in totals)
        reason = problem or ("unknown total" if None in (a, b) else None)
        result[m] = dict(baseline=a, challenger=b, difference=None if reason else b-a,
                         unit=UNITS[m], direction="challenger - baseline", reason=reason)
    return result

def assess(meta, items, judge):
    if Path("desk/judgements.py").exists():
        runpy.run_path("desk/judgements.py")["apply"](meta,items,judge)
