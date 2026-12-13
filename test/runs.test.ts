import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test, type TestContext } from "node:test";
import { ask } from "../src/core/ask.ts";
import { readHomeFile, sync } from "../src/core/sync.ts";
import { openWorld, closeWorld } from "../src/core/world.ts";
import { runLocal } from "../src/harness/local.ts";

function fixture(t: TestContext) {
	const dataDir = mkdtempSync(join(tmpdir(), "scripted-"));
	const world = openWorld({ dataDir });
	t.after(() => {
		closeWorld(world);
		rmSync(dataDir, { recursive: true, force: true });
	});
	const file = readHomeFile("home.json"),
		{ local, evaluations } = file.populations!;
	sync(world, { ...file, populations: { local, evaluations } });
	const run = (input: unknown) => runLocal(world, input);
	const command = { action: "evaluate", arc: "workbench", id: "case", grant: { pauseAfterOne: true } };
	const inspect = () => ask(world, "workbench", "localRun", { id: "case" }).value as any;
	const calls = () => {
		const path = join(dataDir, "runs/provider.sqlite");
		if (!existsSync(path)) return [];
		const db = new DatabaseSync(path, { readOnly: true });
		try {
			return db.prepare("select * from calls").all();
		} finally {
			db.close();
		}
	};
	return { world, dataDir, run, command, inspect, calls };
}

test("invalid commands and exhausted grants dispatch nothing", async (t) => {
	const { run, command, calls, inspect } = fixture(t);
	for (const invalid of [
		null,
		{ action: "start", id: "case" },
		{ ...command, provider: "other" },
		{ ...command, id: "../" },
		...[{ pauseAfterOne: 1 }, { timeoutMs: 0 }, { maxCalls: 5 }, { path: "." }].map((grant) => ({ ...command, grant })),
	])
		await assert.rejects(run(invalid));
	assert.equal((await run({ ...command, grant: { maxCalls: 0 } })).state, "stopped");
	assert.equal(inspect().scheduled, 4);
	assert.equal(calls().length, 0);
});

test("concurrent evaluate and resume keep one dispatch and one judgement per slot", async (t) => {
	const { world, run, command, calls, inspect } = fixture(t);
	const [one, two] = await Promise.all([run(command), run(command)]);
	assert.deepEqual(one, two);
	assert.equal(one.state, "interrupted");
	assert.equal(calls().length, 1);
	const first = inspect().attempts[0];
	await assert.rejects(run({ ...command, grant: { maxCalls: 3 } }), /different inputs/);
	const resume = { action: "resume", arc: "workbench", id: "case" };
	await Promise.all([run(resume), run(resume)]);
	assert.equal(inspect().state, "completed");
	assert.deepEqual(first, inspect().attempts[0]);
	assert.equal(calls().length, 4);
	const original = ask(world, one.arc, "judgement", { id: first.id }).value as any[];
	assert.equal(original.length, 1);
	const check = await run({ action: "rescore", arc: one.arc, attempt: first.id });
	assert.equal(check.state, "completed");
	assert.equal(calls().length, 4);
});

test("timeout consumes the call grant and records the error", async (t) => {
	const { run, command, calls, inspect } = fixture(t);
	await run({ ...command, grant: { timeoutMs: 10, maxCalls: 1 } });
	assert.equal(inspect().errors, 1);
	assert.match(inspect().attempts[0].error, /timed out/);
	assert.equal(calls().length, 1);
});

test("cancellation keeps the completed answer and prevents new calls", async (t) => {
	const { run, command, calls, inspect } = fixture(t);
	await run(command);
	const first = inspect().attempts[0];
	await run({ action: "cancel", arc: "workbench", id: "case" });
	await run(command);
	assert.equal(inspect().state, "cancelled");
	assert.deepEqual(inspect().attempts[0], first);
	assert.equal(calls().length, 1);
});

test("resume refuses a changed plan", async (t) => {
	const { run, command, calls, dataDir } = fixture(t);
	await run(command);
	const file = join(dataDir, "evaluations/trial.case/grant.json");
	const grant = JSON.parse(readFileSync(file, "utf8"));
	grant.plan.tasks[0].numbers = [1, 1];
	writeFileSync(file, JSON.stringify(grant));
	await assert.rejects(run({ action: "resume", arc: "workbench", id: "case" }), /different inputs/);
	assert.equal(calls().length, 1);
});

test("resume collects a journaled call with missing trace and no second dispatch", async (t) => {
	const { dataDir, world, run, command, inspect, calls } = fixture(t);
	await run(command);
	const { id } = inspect().attempts[0];
	const folder = join(dataDir, "evaluations/trial.case", id);
	const file = join(folder, "state.json");
	const state = JSON.parse(readFileSync(file, "utf8"));
	state.state = "running";
	state.pid = 99999999;
	state.events.pop();
	writeFileSync(file, JSON.stringify(state));
	rmSync(join(folder, "attempt.json"));
	const journal = join(dataDir, "runs/provider.sqlite");
	const db = new DatabaseSync(journal);
	const ended = calls()[0].ended;
	db.prepare("update calls set ended=null").run();
	await assert.rejects(run({ action: "resume", arc: "workbench", id: "case" }), /No verified scripted outcome/);
	assert.equal(calls().length, 1);
	db.prepare("update calls set ended=?").run(ended);
	db.close();
	assert.equal((await run({ action: "resume", arc: "workbench", id: "case" })).state, "completed");
	assert.equal(calls().length, 4);
	assert.equal(inspect().calls, 4);
	const attempt = ask(world, "trial.case", "evaluationRun", { id, view: "attempt" }).value as any;
	assert.equal(attempt.trace, null);
	assert.match(attempt.traceMissing, /journal/);
	assert.equal(attempt.answer.parsed.answer, "2");
});
