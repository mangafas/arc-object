import re


def identifier(value):
    if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]*", value):
        raise ValueError(f"expected a portable name, got {value!r}")
    return value


def text(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("expected nonempty text")
    return value.rstrip() + "\n"


def draftUniverse(name=None, subjects=None, views=None):
    if name is None and subjects is None and views is None:
        name = "inventory"
        subjects = {"warehouse": "Counts are cases. Each case holds twelve units."}
        views = {"units": {"type": "code", "meaning": "Convert a count of cases to units. Args {cases}.",
                           "source": "def units(cases):\n    return cases * 12"}}
    if not subjects:
        raise ValueError("supply at least one subject")
    name = identifier(name)
    folder = f"universes/{name}"
    backing = name + "Subjects"
    guide = name + "Guide"
    files = {f"{folder}/{identifier(k)}.md": text(v) for k, v in subjects.items()}
    keys = {}
    extensions = {"markdown": "path", "code": "py", "sqlite": "sql", "agent": "agent", "graph": "graph"}
    entries = {guide: {"type": "markdown", "source": "{arc}.md", "backing": backing,
                       "meaning": f"Start here for {name}. Scope, assumptions and where to look."}}
    if guide in (views or {}):
        raise ValueError(f"generated key already exists: {guide}")
    entries.update(views or {})
    for key, view in entries.items():
        identifier(key)
        if key in ("source", "find", "markdown", "home", backing) or key in subjects:
            raise ValueError(f"conflicting key: {key}")
        kind = view["type"]
        keys[key] = {"type": kind}
        if kind != "code":
            keys[key]["backing"] = identifier(view["backing"])
        files[f"keys/{key}/source.{extensions[kind]}"] = text(view["source"])
        files[f"keys/{key}/meaning.md"] = text(view["meaning"])
    population = {"backing": backing, "ids": "*.md", "keys": list(keys)}
    return {"home": {"backings": {backing: {"location": folder}}, "keys": keys,
                     "populations": {name: population}}, "files": files}
