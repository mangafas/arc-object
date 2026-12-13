"""Read the original workbench snapshots and project new command records on the same schedule."""
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import runpy

DATA = Path(os.environ["ARC_DATA_DIR"])
DEFINITION = Path(__file__).resolve().parents[2] / "universes/evaluations/frozen/arithmetic.json"
PIN = "5867f714b57a0273cff735b3b02730ef62c5dcf27c413c5a5fa055306ee2801e"


def digest(value):
    return sha256(json.dumps(value,sort_keys=True,separators=(",",":")).encode()).hexdigest()


def preview():
    spec = json.loads(DEFINITION.read_bytes())
    path = Path(__file__).resolve().parents[1] / "evaluation/scripted.ts"
    verified = path.exists() and sha256(path.read_bytes()).hexdigest() == PIN
    tasks = [dict(id=k, question=q["prompt"], numbers=q["numbers"], reference=spec["references"][k]["answer"])
             for k,q in spec["questions"].items()]
    return dict(title=spec["title"],question=spec["goal"],tasks=tasks,conditions=list(spec["conditions"]),
                conditionDescriptions={k:v["inline"] for k,v in spec["conditions"].items()},
                repetitions=1,maxCalls=len(tasks)*len(spec["conditions"]),timeoutMs=2000,maxSpend=0,retries=0,
                versions=dict(provider=PIN,definition=sha256(DEFINITION.read_bytes()).hexdigest()),
                missing=[] if verified else ["Restore the reviewed scripted provider."],
                saved=["Inputs and outputs","Judgements and events"],differences=["Two addition questions, no external model."])


def read_run(id):
    if not isinstance(id,str) or not re.fullmatch("[a-zA-Z0-9_-]{1,64}",id):
        raise ValueError("Invalid operation id")
    old = DATA / "runs" / digest(id) / "state.json"
    if old.exists():
        run = json.loads(old.read_bytes())
        return dict(run, snapshot=digest(run), archived=True)
    arc = "trial." + id
    root = DATA / "evaluations" / arc
    grant = json.loads((root / "grant.json").read_bytes())
    if grant["id"] != id:
        raise ValueError("Operation identity mismatch")
    data = runpy.run_path("desk/evaluations.py")["project"](arc,DEFINITION)
    events, states = [], []
    for item in data["attempts"]:
        path = root / item["id"] / "state.json"
        if path.exists():
            state = json.loads(path.read_bytes())
            events.extend(dict(event,attempt=item["id"]) for event in state["events"])
            states.append(state["state"])
            if state["state"] in ("completed","failed"):
                item["ended"] = state["events"][-1]["at"]
        item["reference"] = item["reference"]["answer"]
        if item["answer"]:
            item["answer"] = json.loads(item["answer"])["answer"]
    completed = sum(s in ("completed","failed") for s in states)
    state = ("cancelled" if "cancelled" in states or "abandoned" in states else "stopped" if "stopped" in states else
             "completed" if completed == len(data["attempts"]) else
             "running" if "running" in states and not any(a["status"] == "unknown" for a in data["attempts"]) else "interrupted")
    return dict(data,id=id,kind="local",plan=grant["plan"],at=grant["at"],state=state,events=events,
                scheduled=len(data["attempts"]),completed=completed,calls=sum(e["event"]=="dispatch" for e in events),
                errors=states.count("failed"),error=next((a["error"] for a in data["attempts"] if a["error"]),None))


def inspect_run(id=None):
    if id is not None:
        return read_run(id)
    runs = [dict(json.loads(p.read_bytes()),archived=True) for p in (DATA/"runs").glob("*/state.json")]
    runs.extend(read_run(p.parent.name[6:]) for p in (DATA/"evaluations").glob("trial.*/grant.json"))
    rows = [{k:r[k] for k in ("id","state","kind","at","completed","scheduled","calls","errors","archived","attempt") if k in r}
            for r in runs]
    return dict(preview=preview(),runs=sorted(rows,key=lambda r:r["at"],reverse=True))
