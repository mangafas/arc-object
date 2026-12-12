import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { RUNNERS } from "../src/core/runners.ts";

const task = { id: "sum", answer: "12", prompt: "Total?", hold: ["a"], deliver: [{ arc: "a", key: "value" }] };
const row = {
	task: task.id, arm: "P", handle_form: "H2", run: 1, cell: "sum|P|H2|1",
	answer: "10", expected: task.answer, correct: false, error: null, wall_ms: 12, window_bytes: 64,
};
const repeat = { ...row, run: 2, cell: "sum|P|H2|2" };
const runs = "results/runs.jsonl";
const tasks = "eval/tasks.json";

interface Snapshot {
	digest: string | null;
	status: string;
	issues: string[];
	attempts: { id: string; line: number; record: typeof row | null; issues: string[] }[];
	tasks: Record<string, typeof task>;
}

function fixture(t: TestContext, ...lines: unknown[]) {
	const root = mkdtempSync(join(tmpdir(), "spike-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	mkdirSync(join(root, "eval"));
	mkdirSync(join(root, "results"));
	const setRuns = (...rows: unknown[]) => writeFileSync(join(root, runs),
		rows.map((r) => typeof r === "string" ? r : JSON.stringify(r)).join("\n") + "\n");
	setRuns(...lines);
	writeFileSync(join(root, tasks), JSON.stringify({ tasks: [task] }));
	const pinned = Object.fromEntries([runs, tasks].map((name) => [
		name, createHash("sha256").update(readFileSync(join(root, name))).digest("hex"),
	]));
	const read = () => RUNNERS.code(`
import runpy
def inspect_spike(root, pinned):
    return runpy.run_path("src/evidence/spike.py")["read_spike"](root, pinned=pinned)
`, "spike", { root, pinned }, {
		python: process.env.ARC_PYTHON ?? "python3", harnesses: {}, agentTimeoutMs: 1000,
	}) as unknown as Snapshot;
	return { root, read, setRuns };
}

test("re-reading preserves attempts, units and missing token counters", (t) => {
	const { read } = fixture(t, row, repeat);
	const first = read();
	assert.equal(first.status, "ok");
	assert.deepEqual(first, read());
	assert.deepEqual(first.tasks.sum, task);
	assert.deepEqual(first.attempts.map((a) => a.record), [row, repeat]);
	assert.notEqual(first.attempts[0].id, first.attempts[1].id);
	assert.equal(Object.hasOwn(first.attempts[0].record!, "input_tokens"), false);
});

test("changing one line or the task definition is visible without rewriting prior evidence", (t) => {
	const { root, setRuns, read } = fixture(t, row, repeat);
	const before = read();
	setRuns({ ...row, answer: "12", correct: true }, repeat);
	const after = read();
	assert.equal(after.status, "drift");
	assert.notEqual(after.digest, before.digest);
	assert.notEqual(after.attempts[0].id, before.attempts[0].id);
	assert.deepEqual(after.attempts[1], before.attempts[1]);
	assert.equal(before.attempts[0].record!.correct, false);
	setRuns(row, repeat);
	writeFileSync(join(root, tasks), JSON.stringify({ tasks: [{ ...task, answer: "11" }] }));
	const changed = read();
	assert.equal(changed.status, "drift");
	assert.match(changed.issues.join("\n"), /tasks.json: digest drift/);
	assert.match(changed.attempts[0].issues.join("\n"), /disagrees/);
	assert.equal(changed.attempts[0].record!.expected, task.answer);
});

test("missing source is distinct from an empty result", (t) => {
	const { root, read } = fixture(t, row);
	rmSync(join(root, runs));
	const snapshot = read();
	assert.equal(snapshot.status, "unavailable");
	assert.equal(snapshot.digest, null);
	assert.match(snapshot.issues[0], /runs.jsonl/);
});

test("duplicate, conflicting and malformed lines retain distinct locators and reasons", (t) => {
	const { read } = fixture(t, row, row, { ...row, answer: "9" }, "{", [], { ...repeat, correct: "false" });
	const { status, attempts } = read();
	assert.equal(status, "invalid");
	assert.deepEqual(attempts.map((a) => a.line), [1, 2, 3, 4, 5, 6]);
	assert.equal(new Set(attempts.map((a) => a.id)).size, 6);
	assert.match(attempts[1].issues[0], /duplicate attempt at line 1/);
	assert.match(attempts[2].issues[0], /conflicting attempt at line 1/);
	assert.equal(attempts[3].record, null);
	assert(attempts[3].issues.length > 0);
	assert.match(attempts[4].issues[0], /expected an object/);
	assert.match(attempts[5].issues[0], /correctness/);
});
