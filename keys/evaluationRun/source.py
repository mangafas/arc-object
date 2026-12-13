import json
import os
import re
import subprocess
from hashlib import sha256
from pathlib import Path


FIELDS = {"arc-pi": ["universe", "handleForm", "hold"], "model": ["inline"]}


# Frozen records have a read-only index alongside the original definitions.
def archive(directory, arc):
    path = directory / "frozen/records.json"
    return json.loads(path.read_text()).get(arc, {}) if path.exists() else {}


def records(directory, arc, frozen):
    """Frozen published attempts live in the tracked evidence folder. Others live in the data home."""
    if frozen.get("records"):
        return (directory / frozen["records"]).resolve()
    return Path(os.environ["ARC_DATA_DIR"]) / "evaluations" / arc


def standalone(root, frozen):
    return {name: (root / item["file"], item["handleForm"])
            for name, item in frozen.get("standalone", {}).items() if (root / item["file"]).is_file()}


def saved_ids(root, frozen):
    ids = {p.name for p in root.iterdir() if p.is_dir() and not p.name.startswith(".")} if root.exists() else set()
    return sorted(ids.union(standalone(root, frozen)))


def load(root, arc, run_id, frozen):
    if not isinstance(run_id, str) or not re.fullmatch("[a-z0-9][a-z0-9-]{0,63}", run_id):
        raise ValueError("Invalid evaluation run id")
    original = standalone(root, frozen).get(run_id)
    if original:
        path, form = original
        e = json.loads(path.read_text())
        if e.get("arc") != arc or not e.get("grade"):
            raise ValueError("Incomplete standalone result")
        return dict(id=run_id, arc=arc, state="completed", evidence=e, score=e["grade"]["value"],
                    input=dict(handleForm=form), configurationSource="original launcher default")
    folder = root / run_id
    state = folder / "state.json"
    if state.exists():
        record = json.loads(state.read_text())
        if record["id"] != run_id or record["arc"] != arc:
            raise ValueError("Run identity mismatch")
        if record["state"] == "running":
            try:
                os.kill(record["pid"], 0)
            except ProcessLookupError:
                record = json.loads(state.read_text())
                if record["state"] == "running":
                    record["state"] = "interrupted"
        attempt = folder / "attempt.json"
        if attempt.exists():
            a = json.loads(attempt.read_text())
            if a["id"] != run_id or a["evaluation"] != arc:
                raise ValueError("Attempt identity mismatch")
            record["attempt"] = a
            grade = folder / "grade.json"
            g = json.loads(grade.read_text()) if grade.exists() else None
            record["score"] = g["value"] if g else None
            record["evidence"] = dict(a, question=a["slot"]["question"], prompt=a["given"]["prompt"],
                universe=a["subject"]["sources"].get("universe"), handleForm=a["subject"]["config"].get("handleForm"),
                definition=dict(value=dict(revision=a["revision"])), answer=a["answer"]["raw"], grade=g)
        return record
    if not folder.is_dir():
        return None
    result = folder / "result.json"
    if not result.exists():
        return dict(id=run_id, arc=arc, state="interrupted")
    record = json.loads(result.read_text())
    if record["id"] != run_id or record["arc"] != arc:
        raise ValueError("Run identity mismatch")
    return record


def summary(record):
    e = record.get("evidence") or {}
    trace = e.get("trace") or {}
    grade = e.get("grade") or {}
    score = record.get("score") or {}
    responses = e.get("responses", [])
    asks = e.get("asks")
    usage = [r.get("usage") or {} for r in responses]

    def total(*keys):
        values = [u.get(k) for u in usage for k in keys]
        return sum(values) if values and None not in values else None

    costs = [u.get("cost") or {} for u in usage]
    estimate = (sum(c["total"] for c in costs) if costs and
                all(c.get("total") is not None and not c.get("totalFromProvider") for c in costs) else None)
    opening = usage[0] if usage else {}
    parts = [opening.get(k) for k in ("input", "cacheRead", "cacheWrite")]
    return dict(id=record["id"], at=e.get("started") or next((ev["at"] for ev in record.get("events",[])),None), state=record["state"], error=record.get("error"),
                caps=record.get("caps"), usage=record.get("usage"), overrun=record.get("overrun"),
                driver=e.get("subject", {}).get("driver"), condition=record.get("input", {}).get("condition"),
                openingInput=sum(parts) if None not in parts else None,
                uncached=total("input"), cacheWrite=total("cacheWrite"),
                promptHash=sha256(e["prompt"].encode()).hexdigest() if e.get("prompt") else None,
                question=e.get("question", record.get("input", {}).get("question")),
                revision=e.get("definition", {}).get("value", {}).get("revision", record.get("input", {}).get("revision")),
                scorer=grade.get("receipt", {}).get("source"), universe=e.get("universe"),
                handleForm=e.get("handleForm", record.get("input", {}).get("handleForm")),
                configurationSource=record.get("configurationSource"),
                models=sorted({(r["provider"], r["model"], r.get("thinkingLevel")) for r in responses}),
                status=score.get("status"), points=score.get("points"), possible=score.get("possible"),
                inputTokens=total("input", "cacheRead", "cacheWrite"), cachedTokens=total("cacheRead"),
                outputTokens=total("output"), estimatedUsd=estimate, elapsedMs=e.get("elapsedMs"),
                asks=len(asks) if asks is not None else None,
                askErrors=sum(a["status"] not in ("ok", "empty") for a in asks) if asks is not None else None,
                requests=e.get("requests", len(trace["requests"]) if "requests" in trace else None),
                toolErrors=sum(a["error"] for a in trace["actions"] if not a.get("parent")) if "actions" in trace else None,
                retrievedBytes=sum(a["bytes"] for a in asks) if asks is not None else None,
                actions=len(trace["actions"]) if "actions" in trace else None,
                payloads=len(trace["payloads"]) if trace.get("payloads") else None)


def schedule(arc, spec, revision, frozen):
    if frozen:
        conditions = {name: dict(universe=name, handleForm="H3") for name in frozen["conditions"]}
        repeats = frozen["repeats"]
    else:
        conditions = spec["conditions"]
        repeats = spec.get("repeats", 1)
        if not isinstance(conditions, dict) or not conditions or type(repeats) is not int or repeats < 1:
            raise ValueError("Expected named conditions and positive repeats")
        if spec.get("driver", "arc-pi") not in FIELDS:
            raise ValueError("Unknown driver")
        for name, config in conditions.items():
            if not isinstance(config, dict):
                raise ValueError("Invalid condition " + name)
            driver = config.get("driver", spec.get("driver", "arc-pi"))
            if (not name.strip() or driver not in FIELDS or set(config) - {"driver","description",*FIELDS[driver]}
                    or not isinstance(config.get("inline",""), str)
                    or driver == "arc-pi" and (config.get("universe") not in spec["universes"]
                        or config.get("handleForm", "H3") not in ("H1","H2","H3")
                        or not isinstance(config.get("hold", []), list)
                        or not all(isinstance(x, str) for x in config.get("hold", [])))):
                raise ValueError("Invalid condition " + name)
    if not spec["questions"] or set(spec["questions"]) != set(spec["references"]):
        raise ValueError("Each question needs a reference")
    for repeat in range(1, repeats+1):
        questions = list(spec["questions"])
        if repeat % 2 == 0:
            questions.reverse()
        for index, question in enumerate(questions):
            names = list(conditions)
            original = index if repeat % 2 else len(questions) - index - 1
            if (original + repeat - 1) % 2:
                names.reverse()
            for name in names:
                config = conditions[name]
                if frozen:
                    ident = f"{frozen['prefix']}-{question}-{name}-{repeat}"
                else:
                    identity = json.dumps([arc, revision, question, name, repeat])
                    ident = "eval-" + sha256(identity.encode()).hexdigest()[:32]
                yield dict(id=ident, action="evaluate", arc=arc, revision=revision, question=question,
                           condition=name, repeat=repeat,
                           **(dict(universe=config["universe"], handleForm=config.get("handleForm", "H3"))
                              if "universe" in config else dict(driver="model")))


def replicate(slot, repeat):
    identity = json.dumps([slot["arc"],slot["revision"],slot["question"],slot["condition"],repeat])
    return dict(slot, repeat=repeat, id="eval-" + sha256(identity.encode()).hexdigest()[:32])


def extended(root, arc, spec, revision, frozen):
    slots = list(schedule(arc,spec,revision,frozen))
    yield from slots
    if frozen:
        return
    for ident in sorted(set(saved_ids(root, frozen)) - {slot["id"] for slot in slots}):
        path = root / ident / "state.json"
        if not path.is_file():
            continue
        actual = json.loads(path.read_bytes())["input"]
        if actual["revision"] != revision:
            continue
        if actual["id"] != ident or actual["repeat"] <= spec.get("repeats",1) or not any(replicate(s,actual["repeat"]) == actual for s in slots):
            raise ValueError("Invalid replicate")
        yield actual


def located(root, arc, ident, frozen):
    """The files that hold one slot's saved record."""
    original = standalone(root, frozen).get(ident)
    if original:
        return dict(layout="standalone", record=str(original[0]), state=None)
    folder = root / ident
    state = folder / "state.json"
    for name, layout in (("attempt.json", "attempt"), ("result.json", "legacy")):
        if (folder / name).is_file():
            return dict(layout=layout, record=str(folder / name), state=str(state) if state.is_file() else None)
    return dict(layout=None, record=None, state=str(state) if state.is_file() else None)


def sealed(root, arc, ident, frozen, view):
    """What an attempt arc seals: its record without the trace, or the trace alone."""
    where = located(root, arc, ident, frozen)
    if not where["record"]:
        return None
    record = json.loads(Path(where["record"]).read_bytes())
    evidence = record.get("evidence") if where["layout"] == "legacy" else record
    if view == "trace":
        return evidence.get("trace")
    if where["layout"] == "legacy":
        return dict(record, evidence={k: v for k, v in evidence.items() if k != "trace"})
    return {k: v for k, v in record.items() if k != "trace"}


def repository():
    here = globals().get("__file__")
    for start in ([Path(here).resolve().parents[2]] if here else []) + [Path.cwd(), *Path.cwd().parents]:
        if (start / "src/evaluation/verify.ts").is_file():
            return start
    raise ValueError("Verifier unavailable")


def verification(directory, arc, spec, revision, frozen, snapshot_root=None):
    root = records(directory, arc, frozen)
    planned = "conditions" in frozen or "conditions" in spec
    slots = []
    if planned:
        listed = list(extended(root, arc, spec, revision, frozen)) + [
            dict(id=i) for i in sorted(set(saved_ids(root, frozen)) - {s["id"] for s in extended(root, arc, spec, revision, frozen)})]
    else:
        listed = [dict(id=i) for i in saved_ids(root, frozen)]
    for slot in listed:
        where = located(root, arc, slot["id"], frozen)
        state = json.loads(Path(where["state"]).read_bytes()).get("state") if where["state"] else None
        expected = bool(frozen.get("conditions")) or state in ("completed", "failed")
        slots.append(dict(where, id=slot["id"], expected=expected, **({"question": slot["question"]} if "question" in slot else {})))
    repo = repository()
    scorer = spec.get("scorer", "score")
    request = dict(evaluation=arc, definition=str((directory / ("frozen/arithmetic.json" if arc.startswith("trial.") else arc + ".json")).resolve()),
                   dataDir=os.environ["ARC_DATA_DIR"], evidence=str(repo / "evidence"), frozen=bool(frozen.get("records")),
                   scorer=dict(key=scorer, path=str(repo / "keys" / scorer / "source.py")), slots=slots,
                   **({"snapshotRoot": snapshot_root} if snapshot_root else {}))
    run = subprocess.run(["node", "--disable-warning=ExperimentalWarning", str(repo / "src/evaluation/verify.ts")],
                         input=json.dumps(request), capture_output=True, text=True, timeout=25)
    if run.returncode:
        raise ValueError("Verifier failed: " + (run.stderr.strip().splitlines() or ["exit " + str(run.returncode)])[-1])
    return json.loads(run.stdout)


def evaluation_run(arc, id=None, view=None, index=None, other=None, condition=None, question=None, repeat=None,
                   snapshotRoot=None, **extra):
    if extra:
        raise ValueError("Unsupported evaluationRun option")
    attempt = None
    if arc.startswith("attempt."):
        arc, attempt = arc[len("attempt."):].rsplit(".", 1)
        if id is not None or view not in (None, "trace"):
            raise ValueError("An attempt arc gives its record, or its trace with view=trace")
    path = Path("frozen/arithmetic.json") if arc.startswith("trial.") else Path(f"{arc}.json")
    raw = path.read_bytes()
    revision = sha256(raw).hexdigest()
    spec = json.loads(raw)
    frozen = archive(Path.cwd(), arc)
    root = records(Path.cwd(), arc, frozen)
    if attempt is not None:
        return sealed(root, arc, attempt, frozen, view)
    if view == "verify":
        if id is not None or any(v is not None for v in (condition, question, repeat)):
            raise ValueError("Verify reads every saved attempt; pass only snapshotRoot")
        if snapshotRoot is not None and not isinstance(snapshotRoot, str):
            raise ValueError("snapshotRoot must be a path")
        return verification(Path.cwd(), arc, spec, revision, frozen, snapshotRoot)
    if snapshotRoot is not None:
        raise ValueError("snapshotRoot belongs to view=verify")
    if view == "again":
        if frozen or "conditions" not in spec or arc.startswith("trial."):
            raise ValueError("No configurable repeat")
        record = load(root,arc,id,frozen)
        if not record or record["state"] not in ("completed","failed") or record["input"]["revision"] != revision:
            raise ValueError("Expected a saved attempt at this revision")
        slot = record["input"]
        slots = [s for s in extended(root,arc,spec,revision,frozen)
                 if (s["question"],s["condition"]) == (slot["question"],slot["condition"])]
        if slot not in slots:
            raise ValueError("Unknown attempt")
        return replicate(slot,max(s["repeat"] for s in slots)+1)
    if view == "schedule":
        if id is not None or (repeat is not None and (type(repeat) is not int or repeat < 1)):
            raise ValueError("Select scheduled inputs by question, condition or positive repeat")
        if frozen or "conditions" not in spec:
            raise ValueError("No configurable schedule")
        return [slot for slot in extended(root, arc, spec, revision, frozen)
                if all(v is None or slot[k] == v for k,v in
                       (("condition",condition),("question",question),("repeat",repeat)))]
    if any(v is not None for v in (condition, question, repeat)):
        raise ValueError("Use view=schedule to select inputs")
    if view == "grades":
        grades = []
        for name in saved_ids(root,frozen):
            record = load(root,arc,name,frozen)
            grade = (record.get("evidence") or {}).get("grade")
            if grade:
                value = grade["value"]
                names = list(value["fields"])
                if value["revision"] == revision:
                    names = list(spec["references"][value["question"]])
                if len(names) != value["possible"]:
                    raise ValueError("Missing reference fields for " + name)
                grades.append(dict(id=name,revision=value["revision"],names=names,grade=grade))
        return grades
    if view == "list":
        return [summary(load(root, arc, name, frozen)) for name in saved_ids(root, frozen)]
    if id is not None:
        record = load(root, arc, id, frozen)
        if record is None:
            return None
        evidence = record.get("evidence") or {}
        if view == "attempt":
            return record.get("attempt") or ({k:v for k,v in evidence.items() if k != "grade"} if evidence else None)
        if view == "grade":
            return evidence.get("grade")
        if view == "compare":
            right_record = load(root, arc, other, frozen)
            if not right_record or id == other:
                raise ValueError("Select two different existing runs")
            left, right = summary(record), summary(right_record)
            checks = ("question", "promptHash", "revision", "scorer", "models", "possible")
            mismatches = [k for k in checks if not left[k] or left[k] != right[k]]
            if left["state"] != "completed" or right["state"] != "completed":
                mismatches.append("incomplete")
            if any(row["toolErrors"] and row["asks"] == 0 for row in (left, right)):
                mismatches.append("tool failure before retrieval")
            metrics = ("points", "openingInput", "inputTokens", "outputTokens", "estimatedUsd", "elapsedMs", "asks", "askErrors")
            delta = None if mismatches else {
                k: right[k] - left[k] if None not in (left[k], right[k]) else None for k in metrics}
            return dict(left=left, right=right, mismatches=mismatches, delta=delta)
        if view == "summary":
            return summary(record)
        if view == "submission":
            if record["state"] != "completed" or not evidence.get("grade"):
                raise ValueError("No completed submission")
            return dict(question=evidence["question"], answer=json.loads(evidence["answer"]))
        if view in ("request", "action", "payload"):
            items = (evidence.get("trace") or {}).get(view + "s")
            if items is None:
                raise ValueError("Trace unavailable for this run")
            if type(index) is not int or not 0 <= index < len(items):
                raise ValueError("Trace index out of range")
            return items[index]
        if view is None:
            evidence.pop("trace", None)
            record.pop("attempt", None)
            return record
    if view is not None:
        raise ValueError("Unknown view or missing run id")

    if frozen:
        return dict(revision=revision, questions=list(spec["questions"]),
                    universes=frozen.get("conditions", []), handleForm="H3",
                    command="Frozen study. Use experiment for totals or view=list for saved runs.")
    if "conditions" in spec:
        first = next(schedule(arc, spec, revision, frozen))
        return dict(revision=revision, questions=list(spec["questions"]), conditions=spec["conditions"],
                    driver=spec.get("driver","arc-pi"), fields=FIELDS,
                    repeats=spec.get("repeats",1), input=first,
                    command="Use view=schedule with optional question, condition, repeat. Only pass an authorized input unchanged to arc_run.")
    return dict(revision=revision, questions=list(spec["questions"]), command="Scoring only. No run configured.")
