import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { readFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { MemoryStorage } from "@earendil-works/pi-durable";
import { ask } from "../src/core/ask.ts";
import { openEvaluator } from "../src/evaluation/open.ts";
import { closeWorld } from "../src/core/world.ts";
import { evaluationCommand, schedule } from "../src/evaluation/command.ts";
import { openArc } from "../src/harness/open.ts";
import { calls, fauxModels, textOf } from "./faux.ts";

test("one definition gives a fresh agent scheduled work, comparable results and evidence", async (t) => {
	const root = mkdtempSync(join(tmpdir(), "configured-evaluation-"));
	const defs = join(root, "universes/evaluations");
	mkdirSync(defs, { recursive: true });
	mkdirSync(join(root, "src"));
	symlinkSync(resolve("src/desk"), join(root, "src/desk"));
	const arc = "inventoryCheck";
	const definition = {
		goal: "Find stock by warehouse",
		subject: "inventory",
		snapshot: {},
		scoring: "One point per field",
		questions: { stock: { prompt: "What is the stock code?", format: "Return code and count." } },
		references: { stock: { code: "Q9", count: 12 } },
		universes: { book: { name: "inventory", subjects: { warehouse: "One case of Q9 has twelve units." } } },
		conditions: { names: { universe: "book", handleForm: "H2" }, guide: { universe: "book" } },
		repeats: 2,
	};
	const path = join(defs, arc + ".json");
	writeFileSync(path, JSON.stringify(definition));
	const world = openEvaluator(join(root, "data"), root);
	t.after(() => {
		closeWorld(world);
		rmSync(root, { recursive: true, force: true });
	});
	const read = (key: string, args = {}) => {
		const r = ask(world, arc, key, args);
		assert.equal(r.status, "ok", r.receipt.error);
		return r.value as any;
	};
	const before = read("experiment");
	assert.deepEqual([before.totals.scheduled, before.totals.attempted], [4, 0]);
	const slots = read("evaluationRun", { view: "schedule" });
	assert.deepEqual(
		slots.map((s: any) => s.condition),
		["names", "guide", "guide", "names"],
	);
	const controller = fauxModels(),
		consumer = fauxModels();
	const evaluate = evaluationCommand(world, consumer, { arc, ids: slots.slice(0, 3).map((s: any) => s.id) });
	await assert.rejects(evaluate(slots[3]), /Unauthorized/);
	await assert.rejects(evaluate({ ...slots[0], handleForm: "H1" }), /Unauthorized/);
	assert.equal(consumer.requests.length, 0);
	consumer.faux.setResponses([
		consumer.reply(fauxAssistantMessage('{"code":"Q9","count":12}')),
		consumer.reply(fauxAssistantMessage('{"code":"Q9"}')),
		consumer.reply(fauxAssistantMessage("null")),
	]);
	const opened = await openArc({
		world,
		models: controller.models,
		agent: controller.agent,
		hold: ["home"],
		evaluate,
		storage: new MemoryStorage(),
	});
	try {
		const code = `
			const [arc]=(await tools.arc_ask({arc:"home",key:"find",args:{key:"evaluation"}})).value
			const read=async(key,args)=> (await tools.arc_ask({arc,key,args})).value
			const slots=await read("evaluationRun",{view:"schedule",repeat:1})
			for(const input of slots) await tools.arc_run({input})
			const report=await read("experiment",{view:"selection",measures:["points","possible","scheduled","attempted"]})
			return JSON.stringify(report.rows)
		`;
		controller.faux.setResponses([
			controller.reply(calls(fauxToolCall("codemode", { code }))),
			controller.reply(fauxAssistantMessage("done")),
		]);
		await (await opened.root.submit({ type: "input", content: "Run the first repeat." }, context)).wait(context);
		const output = textOf(controller.requests[1].find((m) => m.role === "toolResult")!);
		assert.match(output, /"points":2/);
		assert.match(output, /"points":1/);
	} finally {
		await opened.close();
	}
	assert.equal(consumer.requests.length, 2);
	assert.doesNotMatch(JSON.stringify(consumer.requests), /inventoryCheck|evaluationRun|arc_run|references/);
	assert.equal((await evaluate(slots[0])).state, "completed");
	assert.equal(consumer.requests.length, 2);
	const current = read("experiment");
	assert.deepEqual(
		[current.totals.scheduled, current.totals.attempted, current.totals.correct, current.totals.points],
		[4, 2, 1, 3],
	);
	const obs = read("observation", { id: slots[1].id, snapshot: current.snapshot });
	assert.equal(obs.item.record.fields.count, "missing");
	assert.equal(read("observation", { id: slots[1].id, snapshot: before.snapshot }).status, "stale");
	assert.equal(read("experiment", { view: "selection", snapshot: before.snapshot }).status, "stale");
	assert.equal(read("evaluationRun", { view: "compare", id: slots[0].id, other: slots[1].id }).delta.points, -1);
	const page = read("experiment", { view: "selection", by: ["task", "condition", "repeat", "id"], limit: 1 });
	assert.equal(page.rows.length, 1);
	assert.equal(page.nextOffset, 1);
	assert.equal(page.totals.scheduled, 4);
	assert.equal(page.rows[0].id, slots[0].id);
	assert.equal(read("evaluationRun", { view: "request", id: slots[0].id, index: 0 }).length > 0, true);
	assert.equal(read("score", read("evaluationRun", { view: "submission", id: slots[1].id })).points, 1);
	assert.equal((await evaluate(slots[2])).state, "completed");
	assert.equal(read("experiment", { view: "selection", scope: "recurring", basis: "guide" }).tasks, 1);
	writeFileSync(path, JSON.stringify({ ...definition, goal: "Changed" }));
	await assert.rejects(evaluate(slots[2]), /changed/);
	assert.equal(consumer.requests.length, 3);
});

test("two drivers, one grant, separate saved grades and a bare model request", async (t) => {
	const root = mkdtempSync(join(tmpdir(), "drivers-"));
	const world = openEvaluator(root);
	t.after(() => {
		closeWorld(world);
		rmSync(root, { recursive: true, force: true });
	});
	const arc = "warehouse",
		slots = schedule(world, arc),
		provider = fauxModels();
	const read = (id: string, view: string) => ask(world, arc, "evaluationRun", { id, view }).value as any;
	const plan = ask(world, arc, "evaluationRun").value as any;
	assert.deepEqual(plan.fields.model, ["inline"]);
	assert.equal(plan.driver, "arc-pi");
	const run = evaluationCommand(world, provider, { arc, ids: slots.map((s) => s.id) });
	provider.faux.setResponses([
		provider.reply(fauxAssistantMessage('{"code":"Q9","count":12}')),
		provider.reply(fauxAssistantMessage('{"code":"Q9"}')),
	]);
	const expected = [];
	for (const slot of slots) {
		const [first, again] = await Promise.all([run(slot), run(slot)]);
		assert.deepEqual(again, first);
		assert.deepEqual(await run(slot), first);
		assert.equal(first.state, "completed");
		const a = read(slot.id, "attempt");
		assert.equal(a.grade, undefined);
		assert.equal(a.score, undefined);
		assert.deepEqual(a, JSON.parse(readFileSync(join(root, "evaluations", arc, slot.id, "attempt.json"), "utf8")));
		const grade = read(slot.id, "grade");
		assert.equal(grade.value.points, slot.condition === "inline" ? 1 : 2);
		if (slot.condition === "inline") {
			assert.equal(a.subject.driver, "model");
			assert.deepEqual(
				a.given.opening.map((m: any) => m.role),
				["user"],
			);
			assert.equal(a.given.hold, undefined);
			assert.doesNotMatch(
				JSON.stringify([a.given, a.trace, provider.requests[1]]),
				/arc_|codemode|working_set|stockroom|legend/,
			);
			assert.deepEqual(a.trace.actions, []);
		} else {
			assert.equal(a.subject.driver, "arc-pi");
			assert.deepEqual(a.given.hold, ["stockroom"]);
		}
		const u = a.responses[0].usage;
		expected.push([slot.condition, 1, 1, grade.value.points, 2, u.input + u.cacheRead + u.cacheWrite]);
	}
	assert.equal(provider.requests.length, 2);
	const selection = { view: "selection", by: ["condition"], measures: ["scheduled", "attempted", "points", "possible", "input"] };
	// The inline condition hands the subject its answer, so the leak check flags it and the default excludes it.
	const report = ask(world, arc, "experiment", { ...selection, contaminated: "include" }).value as any;
	assert.deepEqual(
		report.rows.map((r: any) => [r.condition, r.scheduled, r.attempted, r.points, r.possible, r.input]),
		expected,
	);
	const excluded = ask(world, arc, "experiment", selection).value as any;
	assert.deepEqual(
		excluded.rows.map((r: any) => [r.condition, r.attempted, r.excluded]),
		[["guide", 1, undefined], ["inline", 0, 1]],
	);
});

test("grant caps count all saved response input and report the last session overrun", async (t) => {
	const root = mkdtempSync(join(tmpdir(), "budget-")),
		arc = "budget";
	const defs = join(root, "universes/evaluations");
	mkdirSync(defs, { recursive: true });
	// Pi faux charges one token per four prompt characters, including the role.
	const prompt = "x".repeat(4000 - "user:\nReply with JSON only, without Markdown fences.".length);
	writeFileSync(
		join(defs, arc + ".json"),
		JSON.stringify({
			driver: "model",
			conditions: { bare: {} },
			repeats: 5,
			questions: { q: { prompt } },
			references: { q: { value: 1 } },
			subject: "budget",
			goal: "Count",
			scoring: "Exact",
			snapshot: {},
		}),
	);
	const world = openEvaluator(join(root, "data"), root);
	t.after(() => {
		closeWorld(world);
		rmSync(root, { recursive: true, force: true });
	});
	const provider = fauxModels(),
		slots = schedule(world, arc),
		ids = slots.map((s) => s.id);
	provider.faux.setResponses(slots.map(() => provider.reply(fauxAssistantMessage("null"))));
	for (const caps of [{ maxCostUsd: 0 }, { maxSessions: 0 }]) {
		const result = await evaluationCommand(world, provider, { arc, ids, ...caps })(slots[0]);
		assert.equal(result.state, "stopped");
	}
	const dispatch = evaluationCommand(world, provider, { arc, ids, maxInputTokens: 2500 });
	const results = [];
	for (const slot of slots) results.push(await dispatch(slot));
	assert.equal(provider.requests.length, 3);
	assert.deepEqual(
		results.map((r) => r.usage.inputTokens),
		[1000, 2000, 3000, 3000, 3000],
	);
	assert.equal(results[2].overrun, "maxInputTokens exceeded");
	assert.equal(results[3].error, "maxInputTokens reached");
	assert.equal(results[4].state, "stopped");
});

test("a killed session stays interrupted until an explicit decision", { timeout: 15000 }, async (t) => {
	const dir = mkdtempSync(join(tmpdir(), "interrupt-")),
		arc = "warehouse";
	const world = openEvaluator(dir);
	t.after(() => {
		closeWorld(world);
		rmSync(dir, { recursive: true, force: true });
	});
	const [slot, second] = schedule(world, arc);
	const provider = fauxModels();
	const dispatch = evaluationCommand(world, provider, { arc, ids: [slot.id, second.id] });
	const child = spawn(
		process.execPath,
		[
			"--input-type=module",
			"-e",
			`
		import {openEvaluator} from "./src/evaluation/open.ts";
		import {evaluationCommand,schedule} from "./src/evaluation/command.ts";
		import {fauxModels} from "./test/faux.ts";
		const w=openEvaluator(process.env.ARC_DATA_DIR), p=fauxModels(), arc="warehouse";
		const [slot]=schedule(w,arc);
		p.faux.setResponses([async()=>{console.log("dispatched");await new Promise(()=>{});}]);
		setInterval(()=>{},1000);
		await evaluationCommand(w,p,{arc,ids:[slot.id]})(slot);
	`,
		],
		{ env: { ...process.env, ARC_DATA_DIR: dir } },
	);
	t.after(() => child.kill());
	await once(child.stdout, "data");
	const exited = once(child, "exit");
	child.kill("SIGKILL");
	await exited;
	const read = () => ask(world, arc, "evaluationRun", { id: slot.id }).value as any;
	assert.equal(read().state, "interrupted");
	assert.equal((await dispatch(slot)).state, "interrupted");
	assert.equal((await dispatch(slot, "abandon")).state, "abandoned");
	assert.equal(read().events.at(-1).event, "abandoned");
	assert.equal((await dispatch(second, "cancel")).state, "cancelled");
	assert.equal((await dispatch(second)).state, "cancelled");
	assert.equal(provider.requests.length, 0);
});

test("CLI dispatches only selected slots and records the grant boundary", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "cli-eval-"));
	const world = openEvaluator(dir);
	t.after(() => {
		closeWorld(world);
		rmSync(dir, { recursive: true, force: true });
	});
	const slots = schedule(world, "warehouse");
	const args = [
		"run",
		"warehouse",
		...slots.map((s) => s.id),
		"--max-sessions",
		"1",
		"--max-input-tokens",
		"5000",
		"--max-cost-usd",
		"1",
	];
	const cli = () =>
		JSON.parse(execFileSync("bin/arc", args, { env: { ...process.env, ARC_DATA_DIR: dir }, encoding: "utf8" }));
	const [first, second] = cli();
	assert.equal(first.state, "completed");
	assert.deepEqual(first.caps, { maxSessions: 1, maxInputTokens: 5000, maxCostUsd: 1 });
	assert.equal(second.state, "stopped");
	assert.equal(second.error, "maxSessions reached");
	assert.deepEqual(cli()[0], first);
	assert.equal(ask(world, "warehouse", "evaluationRun", { view: "attempt", id: second.id }).status, "empty");
});

test("a reservation from before state files needs explicit resume", async (t) => {
	const dir = mkdtempSync(join(tmpdir(), "reserved-"));
	const world = openEvaluator(dir);
	t.after(() => {
		closeWorld(world);
		rmSync(dir, { recursive: true, force: true });
	});
	const arc = "warehouse",
		slot = schedule(world, arc)[1],
		provider = fauxModels();
	mkdirSync(join(dir, "evaluations", arc, slot.id), { recursive: true });
	const dispatch = evaluationCommand(world, provider, { arc, ids: [slot.id] });
	assert.equal((await dispatch(slot)).state, "interrupted");
	assert.equal(provider.requests.length, 0);
	provider.faux.setResponses([provider.reply(fauxAssistantMessage("null"))]);
	const result = await dispatch(slot, "resume");
	assert.equal(result.state, "completed");
	assert.equal(result.usage.sessions, 2);
	assert.equal(result.usage.inputTokens, null);
	assert.equal(
		result.events.some((e) => e.event === "resumed"),
		true,
	);
	assert.equal(provider.requests.length, 1);
});
