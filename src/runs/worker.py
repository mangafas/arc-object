"""Explicit local commands only. Run as a short-lived launcher or detached worker."""
from contextlib import contextmanager
from datetime import datetime, timezone
import fcntl
from hashlib import sha256
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import time

HERE = Path(__file__).resolve().parent
read = runpy.run_path(HERE / "read.py")
provider = None if read["missing"]() else runpy.run_path(HERE / "provider.py")


def now():
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def exclusive(folder):
    with (folder / "mutation.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        yield


def save(run, event, **details):
    folder = read["directory"](run["id"])
    if run["state"] in ("cancelled", "failed"):
        for slot in run["attempts"]:
            if slot["status"] == "pending":
                slot["status"] = "missing"
    run["events"].append(dict(at=now(), event=event, **details))
    with tempfile.NamedTemporaryFile(dir=folder, mode="w", delete=False) as file:
        json.dump(run, file, sort_keys=True)
        file.flush()
        os.fsync(file.fileno())
    os.replace(file.name, folder / "state.json")
    fd = os.open(folder, os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def validate(req):
    if not isinstance(req, dict):
        raise ValueError("Expected an object")
    action = req.get("action")
    if action == "start":
        opts = dict(maxCalls=4, timeoutMs=2000, provider="scripted", pauseAfterOne=False)
        if set(req) - {"action", "id", *opts}:
            raise ValueError("Unknown plan option")
        req = {**opts, **req}
        if req["provider"] != "scripted":
            raise ValueError("External providers are disabled")
        if type(req["maxCalls"]) is not int or not 0 <= req["maxCalls"] <= 4:
            raise ValueError("Expected a call limit from 0 to 4")
        if type(req["timeoutMs"]) is not int or not 1 <= req["timeoutMs"] <= 2000:
            raise ValueError("Expected a timeout of 1 to 2000 ms")
        if type(req["pauseAfterOne"]) is not bool:
            raise ValueError("Expected a boolean pauseAfterOne")
    elif action == "rescore":
        if set(req) != {"action", "id", "attempt"} or not isinstance(req["attempt"], str):
            raise ValueError("Expected a historical attempt id")
    elif action not in ("cancel", "resume", "reconcile") or set(req) != {"action", "id"}:
        raise ValueError("Unknown action or unexpected arguments")
    return req


def local_plan(req):
    return read["preview"](req["maxCalls"], req["timeoutMs"], req["pauseAfterOne"])


def schedule(req):
    plan = local_plan(req)
    if plan["missing"] or not provider:
        raise ValueError("Missing reviewed provider or scorer")
    slots = []
    for task in plan["tasks"]:
        for condition in plan["conditions"]:
            case = f'{req["id"]}-{len(slots)+1}'
            inputs = dict(question=task["question"], numbers=task["numbers"], condition=condition)
            slots.append(dict(case=case, id=case+"-1", run=1, retry=0, task=task["id"], question=task["question"],
                              reference=task["reference"], condition=condition, input=inputs, status="pending"))
    return dict(title=plan["title"], question=plan["question"], conditions=plan["conditions"],
                plan=plan, planId=read["digest"](plan), scheduled=len(slots), attempts=slots)


def verify(run):
    expected = schedule(validate(run["request"]))
    if run["planId"] != expected["planId"] or read["digest"](run["plan"]) != run["planId"]:
        raise ValueError("The reviewed plan has changed")
    if run["scheduled"] != expected["scheduled"] or len(run["attempts"]) != expected["scheduled"]:
        raise ValueError("The schedule has changed")
    for slot, frozen in zip(run["attempts"], expected["attempts"]):
        if any(slot.get(k) != v for k, v in frozen.items() if k != "status"):
            raise ValueError("The case inputs have changed")


def rescore(run, node):
    root = Path(os.environ.get("ARC_SPIKE_ROOT") or "~/code/arc-core/tools/arc-object").expanduser()
    scorer = "src/eval/score.ts"
    pin = runpy.run_path(HERE.parent / "desk/trace.py")["SCORER"]
    try:
        source = (root / scorer).read_bytes()
    except OSError:
        raise ValueError("Missing historical scorer") from None
    if sha256(source).hexdigest() != pin:
        raise ValueError("Historical scorer digest drift")
    spike = runpy.run_path(HERE.parent / "evidence/spike.py")["read_spike"](root)
    if spike["status"] != "ok":
        raise ValueError("Historical snapshot unavailable or unverified")
    attempt = run["request"]["attempt"]
    item = next((x for x in spike["attempts"] if x["id"] == attempt), None)
    if item is None:
        raise ValueError("Unknown historical attempt")
    row = item["record"]
    plan = dict(attempt=attempt, source=spike["source"], line=item["line"], recordSha256=item["sha256"],
                tasksSha256=spike["task_digest"], snapshot=spike["digest"], scorer=scorer, sha256=pin,
                answer=row["answer"], reference=row["expected"], maxCalls=0, maxSpend=0)
    run.update(plan=plan, planId=read["digest"](plan), scheduled=1, attempt=attempt)
    run["events"].append(dict(event="accepted", at=run["at"]))
    # Evaluate only the bytes just verified. The historical harness is never imported.
    code = """
        import { stripTypeScriptTypes } from 'node:module';
        import { readFileSync } from 'node:fs';
        const {source, answer, reference} = JSON.parse(readFileSync(0, 'utf8'));
        const {isCorrect} = await import('data:text/javascript;base64,' +
            Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
        console.log(JSON.stringify(isCorrect(reference, answer ?? undefined)));
    """
    result = subprocess.run([node, "--input-type=module", "-e", code], timeout=10, capture_output=True,
                            input=json.dumps(dict(plan, source=source.decode())), text=True, check=True)
    updated = json.loads(result.stdout)
    run.update(state="completed", completed=1, judgement=dict(
        attempt=attempt, answer=row["answer"], reference=row["expected"], original=row["correct"],
        updated=updated, changed=row["correct"] != updated, scorer=pin))
    save(run, "rescored")


def launch(run, event):
    folder = read["directory"](run["id"])
    with (folder / "worker.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        # The child cannot enter the mutation lock until its plan is durable.
        child = subprocess.Popen([sys.executable, "-I", "-B", __file__, "--work", run["id"]],
                                 pass_fds=(lock.fileno(),), start_new_session=True, stdin=subprocess.DEVNULL,
                                 stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        run.update(state="accepted", workerPid=child.pid)
        save(run, event, pid=child.pid)


def collect(run):
    slot = run["attempts"][run["completed"]]
    record = read["provider_record"](slot["id"])
    if (not record or not record["ended"] or record["operation"] != run["id"]
            or run["inFlight"] != slot["id"] or json.loads(record["request"]) != slot["input"]
            or (record["answer"] is None) == (record["error"] is None)):
        raise ValueError("No verified provider outcome. Reconciliation required before further work.")
    if record["error"]:
        slot.update(status="error", error=record["error"])
        run["errors"] += 1
    else:
        slot.update(status=provider["score"](slot["reference"], record["answer"]), answer=record["answer"])
        slot.pop("error", None)
    scorer = run["plan"]["versions"]["scorer"]
    slot.update(started=record["at"], ended=record["ended"], wallMs=record["wallMs"], scorer=scorer,
                evidence=["provider.sqlite calls/" + slot["id"], scorer], asks=[], variants=[], toolReturns=[])
    run.pop("inFlight")
    run["completed"] += 1
    run["calls"] = run["completed"]
    if run.get("cancelRequested"):
        run["state"] = "cancelled"
    elif run["completed"] == run["scheduled"]:
        run["state"] = "failed" if run["errors"] else "completed"
    elif run["completed"] == 1 and run["plan"]["pauseAfterOne"]:
        run["state"] = "interrupted"


def work(id):
    folder = read["directory"](id)
    while True:
        with exclusive(folder):
            run = read["load"](folder)
            if run.get("workerPid") != os.getpid() or run["state"] not in ("accepted", "running"):
                return
            if run["state"] == "accepted":
                run.update(state="running")
                save(run, "running")
        # Leave an observable, cancellable boundary between cases.
        time.sleep(.35)
        with exclusive(folder):
            run = read["load"](folder)
            if run["state"] != "running":
                return
            try:
                verify(run)
            except ValueError as error:
                run.update(state="failed", error=str(error))
                save(run, "failed")
                return
            if run["calls"] >= run["plan"]["maxCalls"]:
                run.update(state="failed", error="Local call budget exhausted")
                save(run, "failed")
                return
            slot = run["attempts"][run["completed"]]
            run.update(inFlight=slot["id"])
            save(run, "reserved", attempt=slot["id"])
        provider["dispatch"](read["PROVIDER"], id, slot, run["plan"]["timeoutMs"])
        with exclusive(folder):
            run = read["load"](folder)
            collect(run)
            save(run, "result", attempt=slot["id"], state=run["state"])
            if run["state"] != "running":
                return


def command(request, node):
    req = validate(request)
    id = req.get("id")
    folder = read["directory"](id)
    action = req["action"]
    folder.mkdir(parents=True, exist_ok=True)
    with exclusive(folder):
        if (folder / "state.json").exists():
            run = read["load"](folder)
            if action in ("start", "rescore"):
                if req != run["request"]:
                    raise ValueError("Operation id already used with different inputs")
            elif run["kind"] != "local":
                raise ValueError("Expected a local run")
            elif action == "resume":
                if run["state"] == "interrupted":
                    verify(run)
                    launch(run, "resumed")
                elif run["state"] not in ("accepted", "running", "completed"):
                    raise ValueError("Cannot resume a " + run["state"] + " operation")
            elif action == "cancel":
                if run["state"] not in ("interrupted", "accepted", "running", "cancelled"):
                    raise ValueError("Cannot cancel a " + run["state"] + " operation")
                if not run.get("cancelRequested"):
                    run["cancelRequested"] = True
                    if not run.get("inFlight"):
                        run["state"] = "cancelled"
                    save(run, "cancel", state=run["state"])
            elif action == "reconcile":
                if run["state"] != "unknown":
                    raise ValueError("No ambiguous dispatch")
                verify(run)
                run["state"] = "interrupted"
                collect(run)
                save(run, "reconciled", state=run["state"])
        elif action in ("start", "rescore"):
            run = dict(id=id, kind="local" if action == "start" else "rescore", at=now(),
                       state="accepted", request=req, completed=0, errors=0, calls=0, events=[])
            if action == "start":
                run.update(schedule(req))
                launch(run, "accepted")
            else:
                rescore(run, node)
        else:
            raise ValueError("Unknown operation id")
        return read["summary"](run)


if __name__ == "__main__":
    if sys.argv[1] == "--work":
        work(sys.argv[2])
    else:
        print(json.dumps(command(json.load(sys.stdin), sys.argv[1])))
