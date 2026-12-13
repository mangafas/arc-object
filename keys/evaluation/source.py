import json
from hashlib import sha256
from pathlib import Path


def evaluation(arc):
    raw = Path(f"{arc}.json").read_bytes()
    spec = json.loads(raw)
    return dict(id=arc, revision=sha256(raw).hexdigest(), goal=spec["goal"],
                subject=spec["subject"], snapshot=spec["snapshot"],
                questions=list(spec["questions"]), scoring=spec["scoring"])
