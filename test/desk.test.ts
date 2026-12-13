import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { ask } from "../src/core/ask.ts";
import { readHomeFile, sync } from "../src/core/sync.ts";
import { closeWorld, openWorld } from "../src/core/world.ts";

test("compare by repeat, preserve missing usage and distinguish a lost trace from a lost observation", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "desk-"));
	const world = openWorld({ dataDir: join(dir, "home") });
	t.after(() => { closeWorld(world); rmSync(dir, { recursive: true, force: true }); });
	const file = readHomeFile("home.json");
	const step4 = file.populations!.step4;
	sync(world, { ...file, populations: { step4 }, backings: { ...file.backings, deskSources: { location: dir } } });
	const store = (name: string, value: string) => {
		mkdirSync(join(dir, name.split("/")[0]), { recursive: true });
		writeFileSync(join(dir, name), value);
		return createHash("sha256").update(value).digest("hex");
	};
	const records = [1, 2, 3].map(run => JSON.stringify({
		task: "sample", cell: "sample|P|H2|" + run, arm: "P", handle_form: "H2", run,
		correct: false, answer: "9", expected: "8", model: "test", at: "2026-01-01", error: null,
	}));
	const log = store("results/runs.jsonl", records.join("\n"));
	const tasks = store("eval/tasks.json", JSON.stringify({ tasks: [{ id: "sample", prompt: "What's missing?", hold: [], answer: "8" }] }));
	// Pin a synthetic corpus in the disposable backing. No production override for digest checks.
	store("evidence/spike.py", readFileSync("src/evidence/spike.py", "utf8") +
		`\n_original = read_spike\ndef read_spike(): return _original(".", pinned={RUNS: "${log}", TASKS: "${tasks}"})\n`);
	store("desk/read.py", readFileSync("src/desk/read.py", "utf8"));
	store("desk/trace.py", readFileSync("src/desk/trace.py", "utf8").replace('os.environ.get("ARC_SPIKE_ROOT")', '"."'));
	const read = (key: string, args = {}) => {
		const a = ask(world, "step4Spike", key, args);
		assert.equal(a.status, "ok", a.receipt.error);
		return a.value as any;
	};
	const result = read("experiment", { scope: "recurring", query: "WHAT'S" });
	assert.equal(result.totals.input, null);
	assert.deepEqual([result.totals.attempted, result.totals.scheduled], [3, 15]);
	assert.deepEqual(result.rows[0].right.attempts, [null, null, null]);
	assert.equal(read("experiment", { query: "elsewhere" }).rows.length, 0);
	const id = result.rows[0].left.attempts[1].id;
	assert.equal(read("recordedAttempts", { offset: 1, limit: 1 }).rows[0].id, id);
	const selection = read("experiment", {view:"selection", scope:"recurring", basis:"P/H2",
		columns:["P/H2","C/H2"], baseline:"P/H2", challenger:"C/H2", measures:["correct"]});
	assert.equal(selection.totals.comparison.correct.reason, "missing slots");
	assert.equal(selection.totals.comparison.correct.difference, null);
	const missing = read("experiment", {...selection.members, where:{condition:"C/H2"}});
	assert.deepEqual(missing.rows.map((r:any) => [r.id,r.repeat]), [[null,1],[null,2],[null,3]]);
	const detail = read("observation", { id });
	assert.equal(detail.item.record.answer, "9");
	assert.equal(detail.trace.status, "unavailable");
	assert.equal(ask(world, "step4Spike", "experiment", { scope: "oops" }).status, "error");
	assert.equal(ask(world, "step4Spike", "observation", { id: "../bad" }).status, "error");
	store("results/runs.jsonl", records.slice(1).join("\n"));
	assert.equal(read("experiment").status, "drift");
	assert.equal(read("experiment").totals, undefined);
});
