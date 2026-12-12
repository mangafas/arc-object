import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test, type TestContext } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { command } from "../src/runs/command.ts";

const python = process.env.ARC_PYTHON || "python3";
const attempt = "spike-91-153a583cab563a3e";
const start = { action: "start", id: "case" };
const resume = { action: "resume", id: "case" };

function fixture(t: TestContext) {
	const root = mkdtempSync(join(tmpdir(), "local-arithmetic-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const folder = join(root, "runs", createHash("sha256").update(JSON.stringify("case")).digest("hex"));
	const file = join(folder, "state.json");
	const spy = join(root, "runs/provider.sqlite");
	const run = (request: unknown) => command(root, request);
	const script = (code: string) => execFileSync(python, ["-I", "-B", "-c", "import runpy, json, os\n" + code], {
		env: { ...process.env, ARC_DATA_DIR: root }, encoding: "utf8",
	});
	const read = (id?: string) => JSON.parse(script(
		`print(json.dumps(runpy.run_path("src/runs/read.py")["inspect_run"](${id ? JSON.stringify(id) : ""})))`));
	const calls = () => {
		if (!existsSync(spy)) return [];
		const db = new DatabaseSync(spy, { readOnly: true });
		try { return db.prepare("select * from calls order by rowid").all(); }
		finally { db.close(); }
	};
	async function until(state: string, completed?: number) {
		for (let n = 0; n < 600; n++) {
			const run = JSON.parse(readFileSync(file, "utf8"));
			if (run.state === state && (completed == null || run.completed === completed)) return run;
			await sleep(20);
		}
		assert.fail(`Timed out waiting for ${state}: ${readFileSync(file, "utf8")}`);
	}
	return { root, file, run, read, calls, script, until };
}

test("read-only preview, invalid plans, disabled provider and missing scorer dispatch nothing", async t => {
	const { root, run, read, calls } = fixture(t);
	const { preview, runs } = read();
	assert.deepEqual(runs, []);
	assert.equal(preview.maxSpend, 0);
	assert.equal(preview.maxCalls, preview.tasks.length * preview.conditions.length * preview.repetitions);
	assert.equal(existsSync(join(root, "runs")), false);
	for (const req of [null, { ...start, id: "../" }, { ...start, id: 1 }, { ...start, path: "arbitrary" },
		{ ...start, provider: "openai" }, { ...start, pauseAfterOne: 1 }, { ...start, timeoutMs: -1 },
		{ ...start, maxCalls: 5 }, { ...resume, provider: "scripted" }, resume]) {
		await assert.rejects(run(req));
	}
	assert.throws(() => execFileSync(process.execPath, ["--input-type=module", "-e", `
		import {command} from './src/runs/command.ts';
		await command(process.env.ARC_DATA_DIR, {action:'rescore',id:'case',attempt:'${attempt}'})
	`], { env: { ...process.env, ARC_DATA_DIR: root, ARC_SPIKE_ROOT: root }, stdio: "pipe" }), /Missing historical scorer/);
	assert.deepEqual(read().runs, []);
	assert.equal(calls().length, 0);
});

const archive = process.env.ARC_SPIKE_ROOT || join(homedir(), "code/arc-core/tools/arc-object");
test("historical judgement is additional, idempotent and has no dispatch", {
	skip: !existsSync(join(archive, "results/runs.jsonl")),
}, async t => {
	const { run, read, calls } = fixture(t);
	const req = { action: "rescore", id: "case", attempt };
	const first = await run(req);
	assert.equal(first.calls, 0);
	assert.deepEqual(await run(req), first);
	assert.deepEqual(read("case").judgement, {
		attempt, answer: "35555", reference: "1635", original: false, updated: false, changed: false,
		scorer: "0e9846959040622845b19f12a07e4074b46387d6919c79450c5aa4dcb5a09446",
	});
	assert.equal(calls().length, 0);
});

test("competing starts and resumes, interrupted file write, durable progress and independent dispatch log", async t => {
	const { run, read, script, until, calls } = fixture(t);
	const request = { ...start, pauseAfterOne: true };
	const submissions = await Promise.all(Array.from({ length: 4 }, () => run(request)));
	assert.equal(new Set(submissions.map(x => x.at)).size, 1);
	assert.ok(submissions.some(x => x.state === "accepted"));
	await assert.rejects(run(start), /different inputs/);
	await until("interrupted", 1);
	const partial = read("case");
	assert.equal(partial.attempts.length, 4);
	assert.equal(partial.attempts[1].status, "pending");
	assert.equal(read().runs[0].state, "interrupted");
	assert.equal((await run(request)).state, "interrupted");
	// Abort in the middle of writing a replacement, before fsync and rename.
	script(`
api = runpy.run_path("src/runs/worker.py")
def abort(value, file, **kw):
    file.write("{")
    file.flush()
    os._exit(0)
json.dump = abort
api["save"](api["read"]["read_run"]("case"), "should not be committed")
raise AssertionError("did not interrupt write")
`);
	assert.deepEqual(read("case"), partial);
	assert.equal(calls().length, 1);
	await Promise.all([run(resume), run(resume)]);
	await until("completed", 4);
	const result = read("case");
	assert.equal(result.planId, partial.planId);
	assert.notEqual(result.snapshot, partial.snapshot);
	assert.deepEqual(result.attempts[0], partial.attempts[0]);
	assert.deepEqual(result.attempts.map((s: { status: string }) => s.status), ["incorrect", "correct", "correct", "correct"]);
	const journal = calls();
	assert.equal(journal.length, result.calls);
	assert.deepEqual(journal.map(r => r.id), result.attempts.map((s: { id: string }) => s.id));
	assert.deepEqual(journal.map(r => r.answer), ["2", "5", "7", "7"]);
	assert.ok(journal.every(r => r.chargeUsd === 0));
});

test("killing the worker between completed cases preserves the first dispatch on restart", async t => {
	const { run, read, until, calls } = fixture(t);
	await run(start);
	const before = await until("running", 1);
	process.kill(before.workerPid, "SIGKILL");
	assert.equal(read("case").state, "interrupted");
	await run(resume);
	const after = await until("completed", 4);
	assert.notEqual(before.workerPid, after.workerPid);
	assert.deepEqual(before.attempts[0], after.attempts[0]);
	assert.equal(calls().length, 4);
});

for (const hasResult of [false, true]) {
	test(`crash during dispatch, provider result available = ${hasResult}`, async t => {
		const { run, read, script, calls } = fixture(t);
		await run(start);
		// Block the next worker checkpoint so the kill is deterministic.
		script(`
import fcntl, signal, time
api = runpy.run_path("src/runs/read.py")
for _ in range(500):
    run = api["read_run"]("case")
    if run["calls"] == 1 and run["completed"] == 0:
        break
    time.sleep(.01)
else:
    raise AssertionError("dispatch never seen")
with (api["directory"]("case") / "mutation.lock").open("a") as lock:
    fcntl.flock(lock, fcntl.LOCK_EX)
    ${hasResult ? "time.sleep(.4)" : ""}
    os.kill(run["workerPid"], signal.SIGKILL)
`);
		const ambiguous = read("case");
		assert.equal(ambiguous.state, "unknown");
		assert.equal(ambiguous.attempts[0].status, "inconclusive");
		await assert.rejects(run(resume), /unknown/);
		const reconcile = run({ action: "reconcile", id: "case" });
		if (hasResult) {
			assert.equal((await reconcile).state, "interrupted");
			assert.equal(read("case").attempts[0].answer, "2");
		} else {
			await assert.rejects(reconcile, /No verified provider outcome/);
			assert.equal(read("case").state, "unknown");
		}
		assert.equal(calls().length, 1);
	});
}

test("zero call budget fails closed, with all unattempted slots accounted for", async t => {
	const { run, read, until, calls } = fixture(t);
	await run({ ...start, maxCalls: 0 });
	await until("failed", 0);
	assert.ok(read("case").attempts.every((s: { status: string }) => s.status === "missing"));
	assert.equal(calls().length, 0);
});

test("provider timeout consumes a reservation and stops at the call limit", async t => {
	const { run, read, until, calls } = fixture(t);
	await run({ ...start, timeoutMs: 10, maxCalls: 1 });
	await until("failed", 1);
	const result = read("case");
	assert.equal(result.errors, 1);
	assert.equal(result.attempts[0].status, "error");
	assert.match(result.attempts[0].error, /timed out/);
	assert.equal(calls().length, 1);
});

test("cancellation before dispatch preserves the schedule and prevents restart", async t => {
	const { run, read, calls } = fixture(t);
	await run(start);
	assert.equal((await run({ action: "cancel", id: "case" })).state, "cancelled");
	await assert.rejects(run(resume), /cancelled/);
	assert.equal((await run(start)).state, "cancelled");
	assert.equal(read("case").scheduled, 4);
	await sleep(400);
	assert.equal(calls().length, 0);
});

test("resume refuses altered limits and substituted inputs", async t => {
	const { file, run, until, calls } = fixture(t);
	await run({ ...start, pauseAfterOne: true });
	const partial = await until("interrupted", 1);
	partial.plan.maxCalls = 30;
	writeFileSync(file, JSON.stringify(partial));
	await assert.rejects(run(resume), /reviewed plan has changed/);
	partial.plan.maxCalls = 4;
	partial.attempts[1].input.numbers = [0, 0];
	writeFileSync(file, JSON.stringify(partial));
	await assert.rejects(run(resume), /inputs have changed/);
	assert.equal(calls().length, 1);
});

test("losing the provider source leaves history readable and preview reports the gap", async t => {
	const { run, until, script } = fixture(t);
	await run({ ...start, maxCalls: 0 });
	await until("failed");
	script(`
import shutil, pathlib
here = pathlib.Path(os.environ["ARC_DATA_DIR"])
shutil.copy("src/runs/read.py", here)
history = runpy.run_path(here / "read.py")["inspect_run"]()
assert history["preview"]["missing"]
assert history["runs"][0]["id"] == "case"
`);
});
