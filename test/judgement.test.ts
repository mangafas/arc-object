import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { runInNewContext } from "node:vm";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { MemoryStorage } from "@earendil-works/pi-durable";
import { ask, canonical, fingerprint } from "../src/core/ask.ts";
import { readHomeFile, sync } from "../src/core/sync.ts";
import { openWorld, closeWorld } from "../src/core/world.ts";
import { judgeAttempt, migrateJudgements } from "../src/evaluation/judgement.ts";
import { runLocal } from "../src/harness/local.ts";
import { openArc } from "../src/harness/open.ts";
import { calls, fauxModels, textOf } from "./faux.ts";

const archive = process.env.ARC_EVIDENCE_DATA || "data";
const energy = join(archive, "energy-evaluator/evaluations");
const spike = process.env.ARC_SPIKE_ROOT || join(homedir(), "code/arc-core/tools/arc-object");
function fixture(t: TestContext, historical = false) {
	const root = mkdtempSync(join(tmpdir(), "judgement-"));
	const dataDir = join(root, "energy-evaluator");
	const keysDir = join(root, "keys");
	cpSync("keys", keysDir, { recursive: true });
	const world = openWorld({ dataDir, keysDir });
	t.after(() => {
		closeWorld(world);
		rmSync(root, { force: true, recursive: true });
	});
	const file = readHomeFile("home.json"),
		{ step4, studies, evaluations, local } = file.populations!;
	sync(world, { ...file, populations: historical ? { step4, studies, local } : { evaluations, local } });
	const read = (arc: string, key: string, args = {}) => {
		const r = ask(world, arc, key, args);
		assert.ok(["ok", "empty"].includes(r.status), r.receipt.error);
		return r.value as any;
	};
	return { world, root, read, dataDir, keysDir };
}

test(
	"published Energy totals, input and original score receipts survive migration",
	{ skip: !existsSync(energy) },
	(t) => {
		const { world, read, dataDir, root } = fixture(t);
		cpSync(energy, join(dataDir, "evaluations"), { recursive: true });
		cpSync(join(archive, "energy-jointShock.json"), join(root, "energy-jointShock.json"));
		migrateJudgements(world);
		migrateJudgements(world);
		for (const [arc, expected] of [
			[
				"energyTransfer",
				[
					[24, 24, 138594],
					[24, 24, 75168],
				],
			],
			[
				"energyTransfer2",
				[
					[24, 24, 63995],
					[24, 24, 77249],
				],
			],
		] as const) {
			const result = read(arc, "experiment", { view: "selection", measures: ["points", "possible", "input"] });
			assert.deepEqual(
				result.rows.map((r: any) => [r.points, r.possible, r.input]),
				expected,
			);
		}
		const risk = read("energyRisk", "evaluationRun", { view: "list" });
		assert.deepEqual(
			risk.map((r: any) => [r.points, r.possible]),
			[
				[0, 6],
				[6, 6],
				[6, 6],
				[6, 6],
			],
		);
		for (const arc of ["energyTransfer", "energyTransfer2", "energyRisk"])
			for (const { id } of read(arc, "evaluationRun", { view: "list" })) {
				const js = read(arc, "judgement", { id });
				const grade = read(arc, "evaluationRun", { id, view: "grade" });
				assert.equal(js.length, 1);
				assert.deepEqual(js[0].receipt, grade.receipt);
				if (arc === "energyRisk")
					assert.deepEqual(read(arc, "score", read(arc, "evaluationRun", { id, view: "submission" })), grade.value);
				assert.equal(js[0].points, grade.value.points);
			}
	},
);

test("changed scorer, fixture rubric and tamper detection on a saved energyTransfer submission", async (t) => {
	const { world, read, dataDir, keysDir } = fixture(t);
	const arc = "energyTransfer",
		id = "transfer-1-gas-broad-1",
		question = "gas";
	const provider = fauxModels();
	const def = readHomeFile("home.json");
	const answer = JSON.parse(readFileSync(join(def.backings!.evaluationDefinitions.location, arc + ".json"), "utf8"))
		.references[question];
	const grade = ask(world, arc, "score", { answer, question });
	const folder = join(dataDir, "evaluations", arc, id);
	mkdirSync(folder, { recursive: true });
	writeFileSync(
		join(folder, "result.json"),
		JSON.stringify({
			arc,
			id,
			state: "completed",
			score: grade.value,
			input: { question, universe: "broad", handleForm: "H3", revision: (grade.value as any).revision },
			evidence: { question, answer: JSON.stringify(answer), grade },
		}),
	);
	migrateJudgements(world);
	const list = () => read(arc, "judgement", { id });
	const [original] = list();
	const source = world.sources.read("score")!.replace("return value == expected", "return False");
	writeFileSync(join(keysDir, "score/source.py"), source);
	const changed = await runLocal(world, { action: "rescore", arc, attempt: id });
	assert.equal(provider.faux.state.callCount, 0);
	assert.equal(list().length, 2);
	assert.equal(read(changed.id, "judgement").source, fingerprint(source));
	assert.equal(read(changed.id, "judgement").points, 3);
	assert.deepEqual(list()[0], original);
	let prompt = "";
	world.harnesses = {
		pi: (spec) => {
			prompt = spec.prompt;
			return {
				command: process.execPath,
				argv: [
					"-e",
					"console.log(process.argv[1])",
					JSON.stringify({
						fields: { pnl: "correct", fxDelta: "correct", position: "correct", loss: "incorrect" },
						note: "Loss sign needs review.",
					}),
				],
			};
		},
	};
	const result = await judgeAttempt(world, { action: "rubric", arc, attempt: id }, true);
	assert.ok(prompt.includes(answer.position));
	assert.equal(result.judgement.source, fingerprint(world.sources.read("rubric")!));
	assert.equal(list().length, 3);
	assert.deepEqual(list()[0], original);
	const file = join(dataDir, "judgements", arc, result.id + ".json");
	const receipt = world.receipts.get(result.judgement.outputReceipt)!;
	assert.equal(receipt.output, fingerprint(readFileSync(file, "utf8")));
	writeFileSync(file, readFileSync(file, "utf8").replace('"incorrect"', '"correct"'));
	assert.notEqual(receipt.output, fingerprint(readFileSync(file, "utf8")));
});

test(
	"Step 4 totals, line 96 codemode review and panel identity, line 91 pinned rescore",
	{ skip: !existsSync(join(spike, "results/runs.jsonl")) },
	async (t) => {
		const { world, read, dataDir } = fixture(t, true);
		const arc = "step4Spike",
			id = "spike-96-3daaeae35c01b8df";
		const legacy = join(archive, "round2/study/B-check/home/runs");
		if (existsSync(legacy)) cpSync(legacy, join(dataDir, "runs"), { recursive: true });
		migrateJudgements(world);
		if (existsSync(legacy)) {
			const old = read("trial.check1", "localRun");
			assert.equal(old.archived, true);
			assert.equal(old.judgement.attempt, "spike-91-153a583cab563a3e");
			const imported = read(arc, "judgement", { id: old.judgement.attempt });
			assert.ok(imported.some((j: any) => j.evidence.includes("trial.check1")));
		}
		assert.equal(
			world.home.list({ key: "judgement", query: "judgement.step4Spike." }).length,
			existsSync(legacy) ? 361 : 360,
		);
		for (const [study, n] of [
			["studyDesk", 20],
			["studyRetest", 17],
			["studyOriginal", 5],
		] as const)
			assert.equal(world.home.list({ query: "judgement." + study + "." }).length, n);
		const comparison = read(arc, "experiment", {
			view: "selection",
			columns: ["C/H2", "C/H3"],
			baseline: "C/H2",
			challenger: "C/H3",
			by: ["task"],
			measures: ["input"],
		});
		assert.equal(comparison.totals.comparison.input.difference, -69100);
		assert.equal(comparison.rows.filter((r: any) => r.comparison.input.difference > 0).length, 12);
		assert.equal(comparison.rows.find((r: any) => r.task === "adapt-6").comparison.input.difference, 123337);
		const controller = fauxModels();
		const opened = await openArc({ world, ...controller, storage: new MemoryStorage() });
		const input = {
			action: "review",
			arc,
			attempt: id,
			reviewer: "Alex",
			fields: { answer: "justified abstention" },
			note: "The required input was absent.",
		};
		const code = `const saved=await tools.arc_run({input:${JSON.stringify(input)}});
	const read=await tools.arc_ask({arc:"step4Spike",key:"judgement",args:{id:"${id}"}});
	return JSON.stringify(read.value.find(j=>j.id===saved.id));`;
		let reviewed;
		try {
			controller.faux.setResponses([
				controller.reply(calls(fauxToolCall("codemode", { code }))),
				controller.reply(fauxAssistantMessage("done")),
			]);
			await (await opened.root.submit({ type: "input", content: "Review" }, context)).wait(context);
			reviewed = JSON.parse(
				textOf(controller.requests[1].find((m) => m.role === "toolResult")!)
					.split("Output:\n")
					.at(-1)!,
			);
		} finally {
			await opened.close();
		}
		const panel = runInNewContext(readFileSync("src/ui/workspace.js", "utf8") + "\njudgementRows", {
			esc: String,
			arcLink: String,
			timestamp: String,
			block: String,
			raw: JSON.stringify,
		});
		const html = panel(read(arc, "judgement", { id }));
		assert.ok(html.includes(reviewed.id));
		assert.equal(read(arc, "observation", { id }).item.id, reviewed.attempt);
		assert.deepEqual(world.links.out(reviewed.id, "judges"), [reviewed.attemptArc]);
		assert.equal(read(reviewed.attemptArc, "judgement").length, 2);
		for (const judge of ["default", "Alex"]) {
			const v = read(arc, "experiment", {
				view: "selection",
				judge,
				columns: ["P/H2"],
				measures: ["correct", "attempted", "disagreement"],
			});
			assert.deepEqual(v.totals, { correct: judge === "default" ? 56 : 57, attempted: 72, disagreement: 1 });
			assert.equal(v.members.judge, judge);
		}
		const count = controller.faux.state.callCount;
		const attempt = "spike-91-153a583cab563a3e";
		const r = await runLocal(world, { arc, action: "rescore", attempt });
		const j = read(r.id, "judgement");
		assert.equal(j.source, "sha256:0e9846959040622845b19f12a07e4074b46387d6919c79450c5aa4dcb5a09446");
		assert.equal(j.points, 0);
		assert.deepEqual(world.links.out(j.id, "judges"), [j.attemptArc]);
		assert.equal(controller.faux.state.callCount, count);
		const finding = {
			action: "review",
			arc: "studyDesk",
			attempt: "B-navigation",
			reviewer: "Casey",
			fields: { answer: "pass" },
			note: "Reviewed navigation.",
		};
		await runLocal(world, finding);
		assert.equal(read("studyDesk", "observation", { id: finding.attempt }).item.record.status, "fail");
		assert.equal(read("studyDesk", "observation", { id: finding.attempt, judge: "Casey" }).item.record.status, "pass");
	},
);

test("saved workbench state and events remain read-only", async (t) => {
	const { world, dataDir, read } = fixture(t);
	const source = join(archive, "round2/study/B-check/home/runs");
	const id = "studyRun",
		path = join(dataDir, "runs", fingerprint(canonical(id)).slice(7));
	mkdirSync(path, { recursive: true });
	const file = join(path, "state.json");
	const old = join(source, path.split("/").at(-1)!, "state.json");
	writeFileSync(
		file,
		existsSync(old)
			? readFileSync(old)
			: JSON.stringify({
					id,
					kind: "local",
					at: "2026-12-12",
					state: "interrupted",
					events: [{ event: "accepted" }, { event: "running" }],
					plan: { title: "Arithmetic", question: "Add", conditions: ["Sum"] },
					attempts: [],
				}),
	);
	const before = JSON.parse(readFileSync(file, "utf8"));
	migrateJudgements(world);
	const run = read("trial." + id, "localRun");
	assert.equal(run.state, before.state);
	assert.deepEqual(run.events, before.events);
	await assert.rejects(runLocal(world, { arc: "workbench", action: "resume", id }), /read-only/);
});

test("a granted repeat creates another attempt, and a rescore preserves the attempt", async (t) => {
	const { read, world } = fixture(t);
	const arc = "warehouse",
		slot = read(arc, "evaluationRun", { view: "schedule" })[0];
	const grant = { maxSessions: 1 };
	const input = { action: "evaluate", arc, id: slot.id, grant };
	await runLocal(world, input);
	const original = read(arc, "evaluationRun", { view: "attempt", id: slot.id });
	const next = read(arc, "evaluationRun", { view: "again", id: slot.id });
	const again = { ...input, id: next.id, again: slot.id };
	await assert.rejects(runLocal(world, { ...again, grant: undefined }), /grant/);
	assert.equal((await runLocal(world, again)).state, "completed");
	assert.equal((await runLocal(world, again)).id, next.id);
	assert.equal(read(arc, "experiment").totals.attempted, 2);
	await runLocal(world, { action: "rescore", arc, attempt: slot.id });
	assert.deepEqual(read(arc, "evaluationRun", { view: "attempt", id: slot.id }), original);
	assert.equal(read(arc, "judgement", { id: slot.id }).length, 2);
});

test(
	"published composition across the frozen spike and desk studies",
	{ skip: !existsSync(join(spike, "results/runs.jsonl")) },
	() => {
		assert.match(
			execFileSync(
				process.execPath,
				["--max-old-space-size=48", "--disable-warning=ExperimentalWarning", "trials/desk/composition.mjs"],
				{ encoding: "utf8" },
			),
			/Stream 240000 120000 0 adapt-6/,
		);
	},
);
