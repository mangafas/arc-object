import json
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from hashlib import sha256
from pathlib import Path


def matches(value, expected):
    if isinstance(expected, dict):
        return (isinstance(value, dict) and value.keys() == expected.keys()
                and all(matches(value[k], v) for k, v in expected.items()))
    if isinstance(expected, str):
        return value == expected
    if type(value) not in (int, float):
        return False
    try:
        return Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) == expected
    except InvalidOperation:
        return False


def score(arc, question, answer):
    raw = Path(f"{arc}.json").read_bytes()
    spec = json.loads(raw, parse_float=Decimal)
    if question not in spec["questions"]:
        raise ValueError("unknown question")
    expected = spec["references"][question]
    result = dict(question=question, revision=sha256(raw).hexdigest(), possible=len(expected))
    if answer is None:
        answer = {}
    if not isinstance(answer, dict) or answer.keys() - expected.keys():
        return dict(result, status="invalid", points=0, fields={})

    fields = {}
    for key, target in expected.items():
        if answer.get(key) is None:
            fields[key] = "missing"
        else:
            fields[key] = "correct" if matches(answer[key], target) else "incorrect"
    points = list(fields.values()).count("correct")
    if points == len(fields):
        status = "correct"
    elif points:
        status = "partial"
    elif "incorrect" in fields.values():
        status = "incorrect"
    else:
        status = "abstained"
    return dict(result, status=status, points=points, fields=fields)
