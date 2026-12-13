import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { MemoryStorage } from "@earendil-works/pi-durable";
import { ask } from "../src/core/ask.ts";
import { closeWorld, openWorld } from "../src/core/world.ts";
import { runLocal } from "../src/harness/local.ts";
import { openArc } from "../src/harness/open.ts";
import { calls, fauxModels, textOf } from "./faux.ts";

test("a deliberate operation crosses clients, while inspections and denied commands dispatch nothing", async t => {
	const dataDir = mkdtempSync(join(tmpdir(), "round2-"));
	const env = { ...process.env, ARC_DATA_DIR: dataDir };
	const cli = (...args: string[]) => JSON.parse(execFileSync("bin/arc", args, { env, stdio: "pipe" }).toString());
	const world = openWorld({ dataDir });
	t.after(() => { closeWorld(world); rmSync(dataDir, { recursive: true, force: true }); });
	const start = { action: "evaluate", arc:"workbench", id: "one", grant:{pauseAfterOne:true} };
	await assert.rejects(runLocal(world, start), /workbench/);
	const file = join(dataDir, "desk.json");
	writeFileSync(file, execFileSync(process.execPath, ["trials/desk/home.ts"]));
	cli("sync", file);
	const server = spawn("bin/arc", ["ui", "0"], {env});
	t.after(() => { server.kill(); });
	const url = String((await once(server.stdout, "data"))[0]).match(/http:\/\/127\.0\.0\.1:\d+/)![0];
	const post = (path: string, input: object, origin = url) => fetch(url + "/api/" + path, {
		method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(input),
	});
	const inspect = (id: string) => ({ arc: "workbench", key: "localRun", args: { id } });
	const read = async (request: object) => (await (await post("ask", request)).json()).value;
	assert.equal((await post("run", start, "https://example.org")).status, 403);
	assert.equal((await post("run", { ...start, provider: "external" })).status, 400);
	assert.equal((await post("run", { ...start, path: "/" })).status, 400);
	assert.equal(ask(world, "workbench", "localRun", start).status, "error");
	const preview = await read({arc:"workbench", key:"localRun"});
	assert.deepEqual(preview.runs, []);
	assert.equal(preview.preview.maxSpend, 0);
	assert.equal(ask(world, "workbench", "localRun", start, {source:"def inspect(arc): return arc"}).value, "workbench");
	const log = join(dataDir, "runs", "provider.sqlite");
	assert.equal(existsSync(log), false);

	async function arc(code: string) {
		const { faux, models, agent, requests, reply } = fauxModels();
		const session = await openArc({ world, models, agent, hold:["home"], storage:new MemoryStorage() });
		try {
			faux.setResponses([reply(calls(fauxToolCall("codemode", {code}))), reply(fauxAssistantMessage("done"))]);
			await (await session.root.submit({type:"input",content:"Check the local run."}, context)).wait(context);
			const output = textOf(requests[1].find(m => m.role === "toolResult")!);
			return JSON.parse(output.split("Output:\n").at(-1)!);
		} finally { await session.close(); }
	}
	const operate = (input: object) => arc("return JSON.stringify(await tools.arc_run({input:" + JSON.stringify(input) + "}))");
	async function waitFor(id: string, state: string) {
		for (let i = 0; i < 50; ++i) {
			const run = await read(inspect(id));
			if (run?.state === state) return run;
			await sleep(60);
		}
		assert.fail("Did not reach " + state + " for " + id);
	}
	const first = await (await post("run", start)).json();
	assert.equal(first.arc, "trial.one");
	const paused = await waitFor("one", "interrupted");
	assert.equal(paused.completed, 1);
	assert.deepEqual(cli("ask", first.arc, "localRun"), paused);
	assert.equal(cli("run", JSON.stringify(start)).id, first.id);
	assert.equal((await operate({action:"resume", arc:"workbench", id:first.id})).arc, first.arc);
	const done = await waitFor("one", "completed");
	assert.deepEqual(done.attempts[0], paused.attempts[0]);
	assert.equal(done.completed, 4);
	const second = await operate({ ...start, id:"two" });
	assert.equal(second.arc, "trial.two");
	await waitFor("two", "interrupted");
	cli("run", JSON.stringify({ action:"resume", arc:"workbench", id:"two" }));
	await waitFor("two", "completed");
	const request = { arc: second.arc, key:"experiment", args:{scope:"all"} };
	const report = await read(request);
	assert.equal(report.totals.scheduled, 4);
	assert.equal(report.totals.correct, 3);
	assert.deepEqual(report, cli("ask", second.arc, "experiment", JSON.stringify(request.args)));
	const answer = { arc: first.arc, key:"observation", args:{id:done.attempts[0].id} };
	const record = await read(answer);
	assert.equal(record.item.id, answer.args.id);
	assert.deepEqual(record, cli("ask", first.arc, "observation", JSON.stringify(answer.args)));
	const receipt = await arc("return JSON.stringify((await tools.arc_ask(" + JSON.stringify(answer) + ")).receipt)");
	assert.equal(world.receipts.get(receipt)?.output, ask(world, first.arc, "observation", answer.args).receipt.output);
	assert.equal(ask(world, first.arc, "observation", {...answer.args, arc:second.arc}).status, "ok");
	assert.equal(ask(world, second.arc, "observation", answer.args).status, "error");
	const db = new DatabaseSync(log, {readOnly:true});
	try {
		assert.equal(db.prepare("select count(*) n from calls").get()!.n, 8);
		assert.equal(db.prepare("select count(distinct id) n from calls").get()!.n, 8);
	} finally { db.close(); }
});
