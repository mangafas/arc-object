"""Read a single local schedule or a version of the desk study. No execution."""
import json
import re
import runpy
from hashlib import sha256
from pathlib import Path


def read(arc):
    if not isinstance(arc, str) or not re.fullmatch(r"[A-Za-z0-9._-]+", arc):
        raise ValueError("invalid experiment id")
    if arc.startswith("trial."):
        data = runpy.run_path("runs/read.py")["read_run"](arc.removeprefix("trial."))
        if data.get("kind", "local") != "local":
            raise ValueError("expected a local experiment")
        kind = "local"
        snapshot = data["snapshot"]
        source = "Local run " + arc.removeprefix("trial.")
        explanation = "A local script produced the answers. This checks the run process and tells us nothing about model performance."
    else:
        source = f"universes/study/{arc}.json"
        raw = (Path("..") / source).read_bytes()
        data = json.loads(raw)
        snapshot = sha256(raw).hexdigest()
        kind = "study"
        explanation = "These checks describe the desk in this version. Human comprehension remains unverified."
    plan = data.get("plan", data)
    meta = dict(arc=arc, kind=kind, state=data["state"], snapshot=snapshot, source=source, status="ok",
                title=plan["title"], question=plan["question"], at=data.get("at"), models=[],
                version=data.get("version"), outcome=data.get("outcome"),
                explanation=data.get("explanation", explanation))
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
        correct = {"correct": True, "incorrect": False, "abstained": False}.get(status) if kind == "local" else None
        record = dict(slot, correct=correct, answer=slot.get("answer"), expected=slot.get("reference"),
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
