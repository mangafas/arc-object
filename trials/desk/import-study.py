"""Publish the reviewed Round 2 records only, after freezing both product builds."""
from hashlib import sha256
import json
from pathlib import Path
import sys

root = Path(sys.argv[1] if len(sys.argv) > 1 else "data/round2")
output = Path("universes/study")
output.mkdir(parents=True, exist_ok=True)

def digest(path):
    return sha256(path.read_bytes()).hexdigest()

def load(file, pin):
    path = root / "study" / file
    if digest(path) != pin:
        raise ValueError("Changed input " + file)
    return json.loads(path.read_text())

# Keep the original assignment and initial reply under observation.
# Headlines are deliberately short. Each finding names its own test.
headings = {
    "goal1": "Could the reader explain the opening page?",
    "goal2": "Could the reader compare a miss with a match?",
    "goal3": "Was the explanation supported by the original record?",
    "goal4": "Could the reader separate visible attempts from overall results?",
    "goal5": "What could the reader still establish without the archive?",
    "goal6": "Could the reader predict the cost and finish interrupted work?",
}
criteria = {
    "navigation": "Open the copied link in a fresh tab. It should return to the same interrupted operation without starting work.",
    "binding": "Locate a new key without knowing its ID. Compare the arc, key, inputs, source and result fingerprints across clients.",
    "dispatch": "One dispatch per scheduled attempt, none for reads or rescoring, and zero external spend.",
    "scope": "Count each selected attempt once. Keep filtered matches separate from the full comparison.",
    "evidence": "Match the task, condition, repeat, line, answer and delivered text to the original records.",
    "rescore": "Store a new judgement with the verified scorer. Preserve the original and make zero provider calls.",
    "schedule": "Stop the worker between cases. Verify that the first result survives and the remaining cases run once.",
    "viewport": "Check page width and keyboard access at desktop and phone sizes.",
}

def excerpt(task, paths):
    # Only reviewed extracts. Never expose general filesystem access to the page.
    named = {Path(f).name: root / "study" / f for f in paths}
    if task == "navigation" and "other-tab.txt" in named:
        return [label + " — " + " · ".join([s for s in named[k].read_text().splitlines()[4:] if s][:3])
                for label,k in [("First tab","paused.txt"), ("Fresh tab","other-tab.txt")] if k in named]
    if task == "dispatch" and "dispatch.json" in named:
        return [f'{r["id"]} · answer {r["answer"]} · charge ${r["chargeUsd"]}' for r in json.loads(named["dispatch.json"].read_text())]
    if task == "schedule" and "completed.json" in named:
        run = json.loads(named["completed.json"].read_text())
        return [f'{r["id"]} · {r["question"]} · {r["condition"]} · {r["status"]}' for r in run["attempts"]]
    return []

def publish(source, version, arc, title, question, at, explanation, outcome, extra=()):
    tasks = {t["id"]: t["prompt"] for t in source["tasks"]}
    attempts = []
    for o in source["observations"]:
        if o["version"] != version:
            continue
        first, *other = o["ratings"]
        disagreement = [r["reason"] for r in other if r["verdict"] != first["verdict"]]
        if o["id"] == "B-goal4":
            disagreement.append("The independent reviewer accepted the answer but challenged the interpretation. Counting the rows correctly does not establish that the page made the filtered result clear.")
        evidence = excerpt(o["task"],o["evidence"]) + ["data/round2/study/" + f for f in o["evidence"]]
        artifacts = {f: digest(root / "study" / f) for f in o["evidence"]}
        proxy = o["reader"].startswith("proxy")
        answer = o["answer"]
        if proxy:
            answer = first["reason"]
            if o.get("friction") and o["friction"] != "None reported":
                answer += "\n\nFriction reported — " + o["friction"]
            evidence.insert(0, o["answer"])
        attempts.append(dict(id=o["id"], task=o["task"], run=1, question=headings.get(o["task"],tasks[o["task"]]),
                             condition="First use · browser agent" if proxy else "Independent check",
                             status=first["verdict"], answer=answer, reference=criteria.get(o["task"],tasks[o["task"]]), prompt=tasks[o["task"]],
                             gap=" ".join(o["missing"]), dissent=" ".join(disagreement),
                             evidence=evidence, artifacts=artifacts, observation=o))
    if not attempts:
        raise ValueError("No observations for " + version)
    attempts.extend(extra)
    study = dict(title=title, version=version[:12], snapshot=version, state="reviewed",
                 at=at, question=question, explanation=explanation, outcome=outcome,
                 conditions=list(dict.fromkeys(o["condition"] for o in attempts)), attempts=attempts)
    path = output / (arc + ".json")
    path.write_text(json.dumps(study, ensure_ascii=False, indent=2) + "\n")
    print(arc, len(attempts), digest(path))

def finding(ident, question, status, criterion, observed, files, condition="Integration check"):
    return dict(id=ident, task=ident, run=1, question=question, condition=condition,
                status=status, reference=criterion, answer=observed, evidence=["data/round2/" + f for f in files],
                artifacts={f:digest(root / f) for f in files})

original = load("graded.json", "2c83c7057f9bdb535f2007ab8670028fd6b324ecfa53c29c0295cd13e2916cdc")
publish(original, "905ba1df7d04466f716e3a6fbd1026a36e59b126", "studyOriginal",
        "Round 2 · Baseline", "What was hard to understand in the original desk?",
        "2026-12-12T16:31:06Z",
        "The owner reported confusion despite passing browser tests. One fresh browser agent tried five tasks. This was a proxy study. No human comprehension score is available.",
        "The reader could count the answers but could not explain the conditions.")
publish(original, "7ef309a82a06aae0464919d5089696d2c5079745e97348e1b35e44c08c912ce3", "studyDesk",
        "Round 2 · First candidate C1", "Did the redesigned Eval Desk work for a new reader?",
        "2026-12-12T16:41:22Z",
        "One new browser agent completed all five historical tasks and one recovery task. The original reader completed four of the five shared tasks. Human understanding remains unverified.",
        "The reader understood the totals. Returning to a run was unreliable.", [
        finding("C1-stale","Did the paused tab notice when another client finished?", "fail",
                "The tab should reflect completion without offering an obsolete Resume action.",
                "After the CLI finished all four cases, the tab still showed one of four finished and offered Resume. Reloading showed the correct state.",
                ["return-c1.json","C1-return.png"]),
        finding("C1-pair","Was each explanation next to the right answer?", "fail",
                "Keep the condition, answer and evidence together.",
                "The first answer’s evidence appeared below the second column. The reader attributed it correctly but reported difficulty reading it.",
                ["desk08/paired.png","review/initial.md"],"Independent review"),
        finding("C1-filter","Could the reader see the filtered result without counting by hand?", "fail",
                "Report attempts matched in the selected rows as well as all-question totals.",
                "Both readers manually counted repeated attempts. In the recurring comparison five questions gave 15 attempts on each side. The page showed only the all-question totals.",
                ["study/B/reader.txt","study/B/09.png"],"Independent review"),
        finding("C1-gap","Could you tell a planned setup from verified delivery?", "fail",
                "Do not assert delivery when its original archive is missing.",
                "The page flagged the missing trace but the condition description still said what the model received. Only the planned setup and logged answer could be checked.",
                ["study/B/12.png","review/initial.md"],"Independent review"),
        finding("R21-scope","Could the evaluator catch a false filtered label?", "fail",
                "Reject a global 344 of 360 label falsely attached to the filtered subset, even if every row is correct.",
                "R2.1 passed the planted defect. It counted rows but ignored the label. The revised checker rejected the same changed screen. The product did not earn a better grade for this repair.",
                ["review/predictions.md","review/paired.ndjson"],"Evaluation audit"),
        finding("R21-binding","Could the evaluator handle a key with no browser request?", "fail",
                "An absent route should give a failed binding check and preserve the other checks.",
                "Hiding a visible key was detected. Removing the entire UI request instead stopped extraction. The revised checker reported a binding failure.",
                ["review/original.ndjson","review/paired.ndjson"],"Evaluation audit")])

after = load("graded-r2.json", "ace76e8f7ba2729e8152156e6e1f22d6c83a5c256da42796574aa947daafdf01")
publish(after, "f85c7db993228fa652ca1699ff09a8e7bc1645fd2c990517d9723246e9035a6d", "studyRetest",
        "Round 2 · Repair C2", "What changed when we tested the Eval Desk again?",
        "2026-12-12T16:47:11Z",
        "A third browser agent saw only the repaired version. It could read both filtered counts and confirm the first result survived a restart. The inspector also reopened the same run from another tab.",
        "The recovery link worked. Human understanding is still untested.", [
        finding("C2-human","Can a person understand the desk without help?", "inconclusive",
                "Observe a new person using the desk without a tour.",
                "The owner found the original page confusing. Three independent browser agents tried successive versions. No human has tested the redesign in this study.",
                ["study/versions-r2.txt","study/versions.txt"],"Evidence gap"),
        finding("C2-link","Did the copied link open the intended run when two were paused?", "pass",
                "Choose the same operation in a fresh tab and track it to completion.",
                "The reviewer paused north32 and east19. The link for north32 opened north32 at 1 of 4. After another client resumed it, the original tab showed 4 of 4.",
                ["review/candidate-route.json","review/retest-route.json"],"Independent review")])
