import runpy

def _read():
    s = runpy.run_path("evidence/spike.py")["read_spike"]()
    meta = {k: s.get(k) for k in ("status", "issues", "source", "digest", "task_source", "task_digest", "importer")}
    return s, meta

def _select(s, where, omit):
    items = s["attempts"]
    fields = {"id", "line", "sha256"} | {k for x in items for k in x["record"]}
    for f in (where, omit):
        if f is not None and (not isinstance(f, dict) or not set(f) <= fields):
            raise ValueError("Use a filter object with fields from " + str(sorted(fields)))
    def matches(x, f):
        return all(x.get(k, x["record"].get(k)) in (v if isinstance(v, list) else [v]) for k, v in f.items())
    return [x for x in items if matches(x, where or {}) and not (omit and matches(x, omit))]

def recordedAttempts(where=None, omit=None, sort=None, offset=0, limit=5, arc=None, **extra):
    if extra:
        raise ValueError("Unknown rows option")
    s, out = _read()
    if out["status"] != "ok":
        return out
    items = _select(s, where, omit)
    if not (type(offset) is int and offset >= 0 and type(limit) is int and 1 <= limit <= 50):
        raise ValueError("Use offset >= 0 and limit 1 to 50")
    if sort:
        key = sort.removeprefix("-")
        if items and key not in items[0]["record"] and key not in ("id", "line", "sha256"):
            raise ValueError("Unknown sort field")
        def value(x):
            v = x.get(key, x["record"].get(key))
            return (v is not None, v)
        items.sort(key=value, reverse=sort.startswith("-"))
    end = offset + limit
    return dict(out, total=len(items), rows=items[offset:end], nextOffset=end if end < len(items) else None)
