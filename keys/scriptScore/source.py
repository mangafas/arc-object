import json
import os
from pathlib import Path
from hashlib import sha256


def scripted(arc, question, answer, id=None):
    raw = Path("frozen/arithmetic.json").read_bytes()
    reference = json.loads(raw)["references"][question]
    revision = sha256(raw).hexdigest()
    if id and arc.startswith("trial."):
        name = sha256(json.dumps(arc[6:]).encode()).hexdigest()
        old = Path(os.environ["ARC_DATA_DIR"]) / "runs" / name / "state.json"
        if old.exists():
            run = json.loads(old.read_bytes())
            slot = next(a for a in run["attempts"] if a["id"] == id)
            reference = {"answer":slot["reference"]}
            revision = run["planId"]
    ok = answer == reference
    status = "correct" if ok else "incorrect"
    return dict(revision=revision, question=question, fields=dict(answer=status),
                status=status, points=int(ok), possible=1)
