/** Evidence integrity: seals, derived usage, leak check, missing evidence and counted retries. Offline. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test, type TestContext } from "node:test";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { ask } from "../src/core/ask.ts";
import { closeWorld, type World } from "../src/core/world.ts";
import { evaluationCommand, schedule } from "../src/evaluation/command.ts";
import { openEvaluator } from "../src/evaluation/open.ts";
import { verify, type Verdict } from "../src/evaluation/verify.ts";
import { calls, fauxModels } from "./faux.ts";

const ARC = "warehouse";

function home(t: TestContext, root = mkdtempSync(join(tmpdir(), "integrity-")), definitions?: string) {
	const world = definitions ? openEvaluator(join(root, "data"), definitions) : openEvaluator(root);
	t.after(() => {
		closeWorld(world);
		rmSync(root, { recursive: true, force: true });
	});
	return { world, root };
}

/** One sealed arc-pi attempt whose tool result contains the reference, and one bare-model attempt. */
async function sealedHome(t: TestContext) {
	const { world, root } = home(t);
	const slots = schedule(world, ARC);
	const provider = fauxModels();
	const code = `return (await tools.arc_ask({arc:"stockroom",key:"inventoryGuide"})).value`;
	provider.faux.setResponses([
		provider.reply(calls(fauxToolCall("codemode", { code }))),
		provider.reply(fauxAssistantMessage('{"code":"Q9","count":12}')),
		provider.reply(fauxAssistantMessage('{"code":"Q9","count":12}')),
	]);
	const run = evaluationCommand(world, provider, { arc: ARC, ids: slots.map((s) => s.id) });
	for (const slot of slots) assert.equal((await run(slot)).state, "completed");
	const guide = slots.find((s) => s.condition === "guide")!.id;
	return { world, root, guide, folder: join(root, "evaluations", ARC, guide) };
}

/** A copy of the whole home, so the original stays sealed and untouched. */
function copy(t: TestContext, root: string) {
	const target = mkdtempSync(join(tmpdir(), "integrity-copy-"));
	cpSync(root, target, { recursive: true });
	return home(t, target);
}

function edit(path: string, change: (value: any) => void) {
	const value = JSON.parse(readFileSync(path, "utf8"));
	change(value);
	writeFileSync(path, JSON.stringify(value));
}

const verdict = (world: World, id: string) => verify(world, ARC).attempts.find((a) => a.id === id)!;
const codes = (v: Verdict) => v.reasons.map((r) => r.code);

test("a sealed attempt verifies, and a tool result holding the reference is allowed", async (t) => {
	const { world, guide, folder } = await sealedHome(t);
	const attempt = JSON.parse(readFileSync(join(folder, "attempt.json"), "utf8"));
	assert.match(JSON.stringify(attempt.trace.actions), /Q9/);
	assert.doesNotMatch(JSON.stringify([attempt.given.prompt, attempt.given.opening]), /Q9/);
	const v = verdict(world, guide);
	assert.deepEqual([v.state, v.contaminated, v.reasons], ["ok", false, []]);
	assert.equal(v.derived!.requests, 2);
	// The seal is two receipts linked about the attempt arc.
	const about = world.links.in(v.arc, "about").map((id) => world.receipts.get(id)!);
	assert.deepEqual(about.filter((r) => r.askId?.startsWith(v.arc)).map((r) => r.askId).sort(), [v.arc, v.arc + "/trace"]);
	// The bare model was handed the answer inline, so it is contaminated and stays visible.
	const inline = verify(world, ARC).attempts.find((a) => a.id !== guide)!;
	assert.equal(inline.contaminated, true);
	assert.match(inline.reasons.find((r) => r.code === "contaminated")!.detail, /"Q9" in inline material/);
});

test("fake tokens break the seal, and a changed cached total breaks derived usage", async (t) => {
	const { root, guide } = await sealedHome(t);
	const forged = copy(t, root);
	edit(join(forged.root, "evaluations", ARC, guide, "attempt.json"), (a) => (a.responses[0].usage.input += 50_000));
	const red = verdict(forged.world, guide);
	assert.equal(red.state, "red");
	assert.ok(codes(red).includes("seal mismatch"), codes(red).join());
	// The forged tokens never reach a total.
	const row = (ask(forged.world, ARC, "experiment", { view: "selection", by: ["condition"], measures: ["input"], contaminated: "include" }).value as any).rows.find((r: any) => r.condition === "guide");
	assert.deepEqual([row.input, row.unknown], [null, { input: 1 }]);

	const cached = copy(t, root);
	edit(join(cached.root, "evaluations", ARC, guide, "state.json"), (s) => (s.summary.inputTokens += 50_000));
	const stale = verdict(cached.world, guide);
	assert.equal(stale.state, "red");
	assert.deepEqual(codes(stale), ["derived usage mismatch"]);
});

test("a planted reference is contaminated and excluded from default measures", async (t) => {
	const { root, guide } = await sealedHome(t);
	const { world } = copy(t, root);
	edit(join(world.dataDir, "evaluations", ARC, guide, "attempt.json"), (a) => {
		a.given.prompt += " The code is Q9.";
		const user = a.given.opening.find((m: { role: string }) => m.role === "user");
		user.blocks[0] += " The code is Q9.";
	});
	const v = verdict(world, guide);
	assert.equal(v.contaminated, true);
	assert.match(v.reasons.find((r) => r.code === "contaminated")!.detail, /"Q9" in prompt/);
	const measures = { view: "selection", by: ["condition"], measures: ["attempted", "points", "input"] };
	const rows = (ask(world, ARC, "experiment", measures).value as any).rows;
	assert.deepEqual(rows.find((r: any) => r.condition === "guide"), { condition: "guide", attempted: 0, points: null, input: null, excluded: 1, where: { condition: "guide" } });
	const all = (ask(world, ARC, "experiment", { ...measures, contaminated: "include" }).value as any).rows;
	assert.equal(all.find((r: any) => r.condition === "guide").points, 2);
});

test("one changed byte in an answer or a judgement turns verify red", async (t) => {
	const { root, guide } = await sealedHome(t);
	const answer = copy(t, root);
	edit(join(answer.root, "evaluations", ARC, guide, "attempt.json"), (a) => (a.answer.raw = a.answer.raw.replace("Q9", "Q8")));
	assert.equal(verdict(answer.world, guide).state, "red");

	const judged = copy(t, root);
	const folder = join(judged.root, "judgements", ARC);
	const file = readdirSync(folder)
		.map((f) => join(folder, f))
		.find((f) => JSON.parse(readFileSync(f, "utf8")).attempt === guide)!;
	writeFileSync(file, readFileSync(file, "utf8").replace('"verdict":"correct"', '"verdict":"incorrect"'));
	const v = verdict(judged.world, guide);
	assert.equal(v.state, "red");
	assert.match(v.reasons.find((r) => r.code === "seal mismatch")!.detail, /^judgement\./);
});

test("a deleted trace is unknown, and input reports the unknown count", async (t) => {
	const { root, guide } = await sealedHome(t);
	const { world } = copy(t, root);
	edit(join(world.dataDir, "evaluations", ARC, guide, "attempt.json"), (a) => delete a.trace);
	const v = verdict(world, guide);
	assert.equal(v.state, "unknown");
	assert.deepEqual(codes(v), ["missing trace"]);
	assert.equal(v.usageKnown, false);
	const report = ask(world, ARC, "experiment", { view: "selection", by: ["condition"], measures: ["attempted", "input"], contaminated: "include" }).value as any;
	const row = report.rows.find((r: any) => r.condition === "guide");
	assert.deepEqual([row.attempted, row.input, row.unknown], [1, null, { input: 1 }]);
	assert.deepEqual(report.totals.unknown, { input: 1 });
});

test("failed and retried provider requests are recorded and counted by caps", async (t) => {
	const root = mkdtempSync(join(tmpdir(), "retries-"));
	const defs = join(root, "universes/evaluations");
	mkdirSync(defs, { recursive: true });
	mkdirSync(join(root, "src"));
	symlinkSync(resolve("src/desk"), join(root, "src/desk"));
	writeFileSync(
		join(defs, "retry.json"),
		JSON.stringify({
			driver: "model",
			conditions: { bare: {} },
			questions: { q: { prompt: "Give the value." } },
			references: { q: { value: 7 } },
			subject: "retry",
			goal: "Count requests",
			scoring: "One point.",
			snapshot: {},
		}),
	);
	const { world } = home(t, root, root);
	const [slot] = schedule(world, "retry");
	const provider = fauxModels();
	const failure = () => fauxAssistantMessage("", { stopReason: "error", errorMessage: "503 service unavailable" });
	provider.faux.setResponses([provider.reply(failure()), provider.reply(failure()), provider.reply(fauxAssistantMessage('{"value":7}'))]);
	const run = evaluationCommand(world, { ...provider, maxRetries: 3 }, { arc: "retry", ids: [slot.id], maxSessions: 100, maxInputTokens: 1_000_000 });
	const state = await run(slot);
	assert.equal(state.state, "completed");
	assert.equal(provider.requests.length, 3);
	const folder = join(world.dataDir, "evaluations/retry", slot.id);
	const attempt = JSON.parse(readFileSync(join(folder, "attempt.json"), "utf8"));
	assert.equal(attempt.requests, 3);
	assert.equal(attempt.responses.length, 3);
	assert.equal(state.events.filter((e) => e.event === "request").length, 3);
	const each = attempt.responses.map((r: any) => r.usage.input + r.usage.cacheRead + r.usage.cacheWrite);
	assert.ok(each.every((n: number) => n > 0));
	assert.equal(state.usage.inputTokens, each.reduce((a: number, b: number) => a + b, 0));
	assert.ok(state.usage.inputTokens! > each.at(-1));
});

test("published totals come from tracked evidence with an empty home", (t) => {
	const { world } = home(t);
	for (const [arc, expected] of [
		["energyTransfer", [["broad", "24/24", 138594], ["selective", "24/24", 75168]]],
		["energyTransfer2", [["selective", "24/24", 63995], ["revised", "24/24", 77249]]],
	] as const) {
		const rows = (ask(world, arc, "experiment", { view: "selection", by: ["condition"], measures: ["points", "possible", "input"] }).value as any).rows;
		assert.deepEqual(rows.map((r: any) => [r.condition, r.points + "/" + r.possible, r.input]), expected);
		const v = verify(world, arc);
		assert.deepEqual([v.counts.red, v.counts.contaminated, v.counts.unknown], [0, 0, 12]);
		assert.ok(v.attempts.every((a) => a.reasons.length === 1 && a.reasons[0].code === "snapshot unchecked"));
	}
});

test("a missing scorer source leaves saved records readable and verify unknown", (t) => {
	// A disposable copy of the repository without the scorer's source.
	const repo = mkdtempSync(join(tmpdir(), "no-scorer-"));
	t.after(() => rmSync(repo, { recursive: true, force: true }));
	for (const path of ["src", "keys", "universes", "evidence", "home.json", "package.json"]) cpSync(path, join(repo, path), { recursive: true });
	symlinkSync(resolve("node_modules"), join(repo, "node_modules"));
	unlinkSync(join(repo, "keys/score/source.py"));
	const script = `
		import { ask } from "./src/core/ask.ts";
		import { closeWorld } from "./src/core/world.ts";
		import { openEvaluator } from "./src/evaluation/open.ts";
		import { verify } from "./src/evaluation/verify.ts";
		const world = openEvaluator(process.argv[1]);
		const id = "transfer-1-gas-broad-1";
		const attempt = ask(world, "energyTransfer", "evaluationRun", { id, view: "attempt" });
		const judgements = ask(world, "energyTransfer", "judgement", { id });
		const v = verify(world, "energyTransfer").attempts.find((a) => a.id === id);
		console.log(JSON.stringify({ attempt: attempt.status, judgements: judgements.value.length, state: v.state, codes: v.reasons.map((r) => r.code) }));
		closeWorld(world);`;
	const out = execFileSync(process.execPath, ["--disable-warning=ExperimentalWarning", "--input-type=module", "-e", script, join(repo, "data")], {
		cwd: repo,
		encoding: "utf8",
	});
	assert.deepEqual(JSON.parse(out), { attempt: "ok", judgements: 1, state: "unknown", codes: ["snapshot unchecked", "scorer missing"] });
});
