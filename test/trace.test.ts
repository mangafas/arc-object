import { execFileSync } from "node:child_process";
import { test } from "node:test";

test("trace joins on request and usage, filters private content and marks absent archives", () => {
	execFileSync(process.env.ARC_PYTHON || "python3", ["-I", "-c", String.raw`
import json, runpy, sqlite3, tempfile, os
api = runpy.run_path("src/desk/trace.py")
db = sqlite3.connect(":memory:")
db.executescript("create table submissions(record); create table entries(id,record,conversation_id,commit_seq)")
db.execute("insert into submissions values (?)", (json.dumps(dict(requestId="x", status="done", conversationId=1, answer=2)),))
messages = [
  dict(role="system", sections=dict(arcs="guidance\nend", representations="delivery", private="secret")),
  dict(role="assistant", provider="a", model="b", usage=dict(input=2),
       content=[dict(type="thinking", text="secret"), dict(type="text", text="ANSWER: 4")])]
for i, m in enumerate(messages, 1):
    db.execute("insert into entries values (?,?,1,?)", (i,json.dumps(dict(model=[m])),i))
row = {"cell":"x", "turns":1, "input_tokens":2, "model":"a/b", "class":"adapt", "arm":"P"}
read = api["read_entries"]
result = read(db,row)
assert result["delivered"] == "delivery" and result["final"] == "ANSWER: 4"
assert "secret" not in json.dumps(result)
assert read(db,dict(row,arm="C"))["delivered"] is None
for change in (dict(cell="y"),dict(input_tokens=3),dict(model="b/c")):
    try: read(db,dict(row,**change))
    except ValueError: pass
    else: raise AssertionError(change)
with tempfile.TemporaryDirectory() as root:
    os.environ["ARC_SPIKE_ROOT"] = root
    item = dict(record=row, id="one")
    result = api["trace"](dict(status="ok", attempts=[item]),item)
    assert result["status"] == "unavailable" and not result["scorer"]["available"]
    assert "complete" in result["gap"] and root not in result["gap"]
`]);
});
