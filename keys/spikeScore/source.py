from hashlib import sha256
import json
import os
from pathlib import Path
import runpy
import subprocess


def score(arc, id):
    root = Path(os.environ.get("ARC_SPIKE_ROOT") or "~/code/arc-core/tools/arc-object").expanduser()
    api = runpy.run_path("desk/trace.py")
    source = (root / "src/eval/score.ts").read_bytes()
    if sha256(source).hexdigest() != api["SCORER"]:
        raise ValueError("Historical scorer digest drift")
    meta, _, _, items = api["read"](arc)
    item = next((i for i in items if i["id"] == id), None)
    if meta["status"] != "ok" or not item:
        raise ValueError("Unknown or unverified historical attempt")
    row = item["record"]
    # Import only the bytes checked above. Never load the archived harness.
    code = """
        import { stripTypeScriptTypes } from 'node:module';
        import { readFileSync } from 'node:fs';
        const {source, answer, reference} = JSON.parse(readFileSync(0, 'utf8'));
        const {isCorrect} = await import('data:text/javascript;base64,' +
            Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
        console.log(JSON.stringify(isCorrect(reference, answer ?? undefined)));
    """
    result = subprocess.run(["node", "--input-type=module", "-e", code], timeout=10, capture_output=True,
        input=json.dumps(dict(answer=row["answer"], reference=row["expected"], source=source.decode())),
        text=True, check=True)
    correct = json.loads(result.stdout)
    status = "correct" if correct else "incorrect"
    return dict(fields={"answer": status}, status=status, points=int(correct), possible=1,
                revision=meta["task_digest"], scorer="sha256:" + api["SCORER"])
