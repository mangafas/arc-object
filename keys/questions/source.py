import json
from pathlib import Path


def questions(arc):
    return json.loads(Path(f"{arc}.json").read_text())["questions"]
