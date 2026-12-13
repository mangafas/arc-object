"""Read immutable assessments. The original score remains the default at its revision."""
import json
import os
from hashlib import sha256
from pathlib import Path
import runpy
import re
from contextlib import closing
import sqlite3

DATA = Path(os.environ["ARC_DATA_DIR"])
ROOT = DATA / "judgements"


def saved(arc):
    for path in sorted((ROOT / arc).glob("*.json")):
        value = json.loads(path.read_bytes())
        if value["arc"] != arc or value["id"] != path.stem:
            raise ValueError("Judgement identity mismatch")
        yield value


def revision(meta, record):
    return record.get("revision") or meta.get("task_digest") or meta.get("planId") or meta["snapshot"]


def target(meta, item):
    r = item["record"]
    kind = meta["kind"]
    fields = list(r["expected"]) if kind == "evaluation" else ["answer"]
    status = r["status"]
    receipt = r.get("gradeReceipt")
    evidence = [item["id"], *(r.get("evidence") or [])]
    if kind == "historical":
        evidence += [meta["source"] + "#" + str(item["line"]), item["sha256"]]
    result = dict(arc=meta["arc"], attempt=item["id"], kind=kind, revision=revision(meta,r),
                  question=r["task"], prompt=r.get("question"), answer=r["answer"], reference=r["expected"],
                  names=fields, evidence=evidence, status=status, original=None)
    if status in ("missing","pending","blocked","unknown"):
        return result
    if kind == "study":
        who = dict(reviewer=r["condition"])
    elif kind == "historical":
        who = dict(key="spikeScore", source="sha256:" + meta["scorer"])
    elif receipt:
        who = dict(key=receipt["key"], source=receipt["source"])
        evidence.append(receipt["id"])
    elif kind == "local":
        who = dict(key="scriptScore", source="sha256:"+meta["archivedScorer"] if meta.get("archivedScorer") else r.get("scorer"))
    else:
        return result
    verdicts = r.get("fields") or {}
    if kind == "historical":
        verdicts = {"answer":"correct" if r["correct"] else "incorrect"}
    result["evidence"] = list(dict.fromkeys(evidence))
    result["original"] = dict(**who, fields={k:verdicts.get(k,status) for k in fields},
        at=(receipt or {}).get("at") or r.get("at") or meta.get("at"),
        note=r.get("dissent") or r.get("error") or r.get("gap") or "Recorded " + status,
        receipt=receipt, status=status)
    return result


def inspect(arc, ident, view):
    if arc.startswith("judgement."):
        owner = arc[len("judgement."):].rsplit(".",1)[0]
        return json.loads((ROOT / owner / (arc + ".json")).read_bytes())
    if arc.startswith("attempt."):
        with closing(sqlite3.connect((DATA / "links.sqlite3").as_uri()+"?mode=ro",uri=True)) as db:
            return [inspect(row[0],None,None) for row in db.execute(
                'select "from" from links where "to"=? and kind=? order by 1', (arc,"judges"))]
    if view == "history":
        return [dict(id=j["id"],attempt=j["attempt"],judge=j["judge"],at=j["at"],arc=arc)
                for j in saved(arc) if not j.get("imported")]
    if view in ("target","originals"):
        api = runpy.run_path("desk/trace.py" if arc == "step4Spike" else "desk/read.py")
        meta, _, tasks, items = api["read"](arc)
        if meta["status"] != "ok":
            if view == "originals":
                return []
            raise ValueError("Unverified source")
        if meta["kind"] == "historical":
            meta["scorer"] = api["SCORER"]
        if view == "originals":
            return [t for item in items if (t := target(meta,item))["original"]]
        for item in items:
            if item["id"] == ident:
                return dict(target(meta,item), prompt=tasks[item["record"]["task"]]["prompt"])
        raise ValueError("Unknown attempt")
    if view is not None or not isinstance(ident,str):
        raise ValueError("Expected a saved attempt id")
    suffix = ident
    if not re.fullmatch("[A-Za-z0-9][A-Za-z0-9_.:-]*",ident) or ".." in ident:
        suffix = sha256(json.dumps(ident,ensure_ascii=False).encode()).hexdigest()[:32]
    linked = inspect("attempt." + arc + "." + suffix,None,None)
    return sorted((j for j in linked if j["arc"] == arc and j["attempt"] == ident),
                  key=lambda j:(not j["default"],j["at"] or ""))


def apply(meta, items, judge):
    if not isinstance(judge,str) or not judge:
        raise ValueError("Expected a judge name")
    groups = {}
    choices = set()
    digest = sha256(meta["snapshot"].encode())
    revisions = {item["id"]:revision(meta,item["record"]) for item in items}
    for j in saved(meta["arc"]):
        if j["revision"] != revisions.get(j["attempt"]):
            continue
        groups.setdefault(j["attempt"],[]).append(j)
        if not j["default"]:
            digest.update(j["id"].encode())
            choices.add(j["judge"])
    meta.update(judge=judge, judges=["default",*sorted(choices)])
    for item in items:
        r = item["record"]
        js = groups.get(item["id"],[])
        if not js:
            continue
        original = next((j for j in js if j["default"]),None)
        selected = max((j for j in js if j["judge"] == judge or j.get("key") == judge),
                       key=lambda j:j["at"] or "", default=original) if judge != "default" else original
        r["disagreement"] = len({tuple(sorted((k,f["verdict"]) for k,f in j["fields"].items())) for j in js}) > 1
        if not selected:
            continue
        r.update(judgement=selected["id"], judge=selected["judge"])
        if meta["kind"] == "study":
            r["status"] = selected["status"]
        else:
            r.update(correct=selected["points"] == selected["possible"], status=selected["status"])
            if r.get("possible") is not None:
                r.update(points=selected["points"], possible=selected["possible"],
                         fields={k:v["verdict"] for k,v in selected["fields"].items()})
    if choices:
        meta["snapshot"] = digest.hexdigest()
