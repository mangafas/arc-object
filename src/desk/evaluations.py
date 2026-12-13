"""Project the evaluator's schedule and saved sessions onto the desk, without copying traces."""
import json
import os
import runpy
from hashlib import sha256
from pathlib import Path


def project(arc, definition):
    api = runpy.run_path(str(Path(__file__).resolve().parents[2] / "keys/evaluationRun/source.py"))
    raw = definition.read_bytes()
    spec = json.loads(raw)
    revision = sha256(raw).hexdigest()
    digest = sha256(raw)
    frozen = api["archive"](definition.parent, arc)
    root = api["records"](definition.parent, arc, frozen)
    unchecked = "Not verified."
    try:
        checked = {v["id"]: v for v in api["verification"](definition.parent, arc, spec, revision, frozen)["attempts"]}
    except (ValueError, OSError) as error:
        checked, unchecked = {}, str(error)
    planned = "conditions" in frozen or "conditions" in spec
    if planned:
        schedule = api["extended"](root, arc, spec, revision, frozen)
    else:
        # Ad hoc runs have no recorded denominator. Keep each separate.
        ids = api["saved_ids"](root, frozen)
        schedule = (dict(id=i, condition=i, repeat=1) for i in ids)

    attempts, descriptions, models, times = [], {}, set(), []
    for slot in schedule:
        ident, name = slot["id"], slot["condition"]
        record = api["load"](root, arc, ident, frozen)
        digest.update(json.dumps(record, sort_keys=True, separators=(",", ":")).encode())
        state = record["state"] if record else "pending"
        evidence = (record or {}).get("evidence") or {}
        summary = api["summary"](record) if record else {}
        actual = (record or {}).get("input") or {}
        question = slot.get("question") or summary.get("question") or actual.get("question")
        if not planned and not question:
            question = next(iter(spec["questions"])) if len(spec["questions"]) == 1 else None
        if question not in spec["questions"]:
            raise ValueError(f"Unknown question for {ident}")
        if planned and state in ("completed", "failed") and not actual:
            raise ValueError(f"Missing schedule identity: {ident}")
        if planned and actual and any(slot.get(k) != actual.get(k) for k in ("revision","question","universe","handleForm")):
            raise ValueError(f"Run outside schedule: {ident}")
        if planned and not frozen and actual and actual != slot:
            raise ValueError(f"Changed slot: {ident}")
        if summary.get("revision") not in (None, revision) or summary.get("question") not in (None, question):
            raise ValueError(f"Changed evaluation: {ident}")
        config = spec.get("conditions", {}).get(name, {})
        descriptions[name] = config.get("description") or " · ".join(filter(None, [
            slot.get("driver"), slot.get("universe", actual.get("universe")), slot.get("handleForm", summary.get("handleForm"))]))
        models.update(row[1] for row in summary.get("models", []))
        if evidence.get("started"):
            times.append(evidence["started"])
        verdict = checked.get(ident)
        if record and not verdict and ident not in checked:
            verdict = dict(state="unknown", contaminated=False, usageKnown=False,
                           reasons=[dict(level="unknown", code="unverified", detail=unchecked)])
        usage = verdict is None or verdict["usageKnown"]
        status = {"pending":"pending", "unresolved":"unknown", "failed":"error",
                  "running":"pending", "interrupted":"unknown", "abandoned":"missing", "cancelled":"missing",
                  "stopped":"blocked", "unknown":"unknown", "completed":summary.get("status") or "unknown"}[state]
        if not status:
            raise ValueError(f"No verdict for {ident}")
        attempts.append(dict(id=ident, task=question, question=spec["questions"][question]["prompt"],
            condition=name, run=slot["repeat"], status=status, answer=evidence.get("answer"),
            reference=spec["references"][question], error=summary.get("error"),
            wallMs=summary.get("elapsedMs"), input_tokens=summary.get("uncached") if usage else None,
            cached_tokens=summary.get("cachedTokens") if usage else None,
            cache_write_tokens=summary.get("cacheWrite") if usage else None,
            opening_input=summary.get("openingInput"), output_tokens=summary.get("outputTokens") if usage else None,
            cost_estimate=summary.get("estimatedUsd") if usage else None,
            integrity=dict(state=verdict["state"], reasons=verdict["reasons"]) if verdict else None,
            contaminated=bool(verdict and verdict["contaminated"]), asks=summary.get("asks"), ask_errors=summary.get("askErrors"),
            points=0 if state == "failed" else summary.get("points"), possible=len(spec["references"][question]),
            fields=((record or {}).get("score") or {}).get("fields"),
            gradeReceipt=(evidence.get("grade") or {}).get("receipt"), scorer=summary.get("scorer"), revision=revision, universe=summary.get("universe"),
            requests=summary.get("requests"), actions=summary.get("actions"), payloads=summary.get("payloads"),
            evidence=[ident] if evidence else [], gap="No saved session evidence." if not evidence else None))
    if not descriptions:
        descriptions["Unscheduled"] = "No saved sessions in this home."
    return dict(rerunnable=planned and not frozen, title=spec.get("title", arc), question=spec["goal"], conditions=list(descriptions),
                conditionDescriptions=descriptions, attempts=attempts, snapshot=digest.hexdigest(),
                state="incomplete" if not attempts or any(a["status"] in ("pending","unknown","blocked","missing") for a in attempts) else "completed",
                at=max(times, default=None),
                models=sorted(models), explanation=spec["scoring"] + ("" if planned else " Only saved runs are shown."))
