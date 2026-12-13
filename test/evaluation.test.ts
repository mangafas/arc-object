import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { MemoryStorage } from "@earendil-works/pi-durable";
import { openArc } from "../src/harness/open.ts";
import { calls, fauxModels, textOf } from "./faux.ts";
import { openDraft } from "../src/draft-world.ts";
import { ask } from "../src/core/ask.ts";
import { readHomeFile, sync } from "../src/core/sync.ts";
import { closeWorld, openWorld } from "../src/core/world.ts";

function evaluator(t: TestContext) {
	const dataDir = mkdtempSync(join(tmpdir(), "evaluation-"));
	const world = openWorld({ dataDir });
	t.after(() => { closeWorld(world); rmSync(dataDir, { recursive: true, force: true }); });
	const file = readHomeFile("home.json");
	sync(world, { ...file, populations: { evaluations: file.populations!.evaluations } });
	return world;
}

test("discover the evaluation and extract a question without the answer key", t => {
	const world = evaluator(t);
	assert.deepEqual(ask(world, "home", "find", { key: "evaluation" }).value, ["energyRisk", "energyTransfer", "energyTransfer2", "warehouse"]);
	const definition = ask(world, "energyRisk", "evaluation").value as any;
	assert.equal(definition.subject, "energy-portfolio");
	assert.deepEqual(definition.questions, ["jointShock"]);
	assert.match(definition.snapshot["data/positions-v1.json"], /^[a-f0-9]{64}$/);
	const questions = ask(world, "energyRisk", "questions").value as any;
	assert.deepEqual(Object.keys(questions), definition.questions);
	assert.match(questions.jointShock.prompt, /including FX/);
	assert.doesNotMatch(JSON.stringify(questions), /EN-005|839134|Oliver Reed|reference/);
});

const complete = {
	stressPnl: -839134.3931, worstId: "EN-005", contribution: -599437.85,
	breaches: { "Sofia Laurent": 3860800, "Oliver Reed": 4855800 },
	mtm: 467500, energyDelta: 8508500,
};

test("score the frozen engine result reproducibly and inspect the scorer", t => {
	const world = evaluator(t);
	const args = { question: "jointShock", answer: complete };
	const first = ask(world, "energyRisk", "score", args);
	assert.equal(first.status, "ok", first.receipt.error);
	const result = first.value as any;
	assert.equal(result.status, "correct");
	assert.equal(result.points, 6);
	assert.equal(result.possible, 6);
	assert.equal(result.revision, (ask(world, "energyRisk", "evaluation").value as any).revision);
	assert.deepEqual(ask(world, "energyRisk", "score", args).value, result);
	assert.match(String(ask(world, "score", "source").value), /def score/);
});

test("separate missing knowledge, wrong scope, abstentions and malformed submissions", t => {
	const world = evaluator(t);
	const grade = (answer: any) => {
		const r = ask(world, "energyRisk", "score", { question: "jointShock", answer });
		assert.equal(r.status, "ok", r.receipt.error);
		return r.value as any;
	};
	assert.equal(grade(null).status, "abstained");
	assert.equal(grade({ worstId: null }).status, "abstained");
	const partial = grade({ worstId: "EN-005" });
	assert.equal(partial.status, "partial");
	assert.equal(partial.points, 1);
	assert.equal(partial.fields.mtm, "missing");
	assert.equal(grade({ stressPnl: 839134.39 }).status, "incorrect");
	for (const breaches of [
		{ "Oliver Reed": 2511700 }, { ...complete.breaches, "James Walker": 1 },
		{ ...complete.breaches, "Oliver Reed": 2511700 },
	]) {
		const result = grade({ ...complete, breaches });
		assert.equal(result.points, 5);
		assert.equal(result.fields.breaches, "incorrect");
	}
	for (const stressPnl of [true, "-839134.39", -839134.395, 1e100])
		assert.equal(grade({ ...complete, stressPnl }).points, 5);
	for (const answer of ["", [], { ...complete, unrelated: true }])
		assert.equal(grade(answer).status, "invalid");
	assert.equal(ask(world, "energyRisk", "score", { question: "unknown", answer: null }).status, "error");
	assert.equal(ask(world, "energyRisk", "score", { question: "jointShock" }).status, "error");
});

test("reviewed answering drafts can change views but cannot ask for grades or run arbitrary sources", t => {
	const world = evaluator(t);
	const before = ask(world, "energyRisk", "evaluation").value;
	for (const count of [20, 24]) {
		const draft = openDraft({
			name: "portfolio", subjects: { book: "Position count" },
			views: { positions: { type: "code", meaning: "Count", source: "def count(): return " + count } },
		}, {}, { variants: false });
		t.after(draft.close);
		assert.equal(ask(draft.world, "book", "positions").value, count);
		assert.equal(ask(draft.world, "energyRisk", "score").status, "unknown-arc");
		assert.equal(ask(draft.world, "score", "source").status, "unknown-arc");
		assert.deepEqual(ask(draft.world, "home", "find", { key: "evaluation" }).value, []);
		const attempt = ask(draft.world, "book", "positions", {}, { source: "def read(): return 'unreviewed'" });
		assert.equal(attempt.status, "error");
		assert.match(attempt.receipt.error!, /variants disabled/);
		assert.deepEqual(ask(world, "energyRisk", "evaluation").value, before);
	}
});

test("Pi codemode can find a definition and grade a saved submission through Arc alone", async t => {
	const world = evaluator(t);
	const { faux, models, agent, reply, requests } = fauxModels();
	const opened = await openArc({ world, storage: new MemoryStorage(), models, agent, hold: ["home"] });
	try {
		const code = `
			const [arc] = (await tools.arc_ask({arc:"home",key:"find",args:{key:"evaluation"}})).value;
			const [question] = (await tools.arc_ask({arc,key:"evaluation"})).value.questions;
			const {value} = await tools.arc_ask({arc,key:"score",args:{question,answer:${JSON.stringify(complete)}}});
			return [arc,question,value.status,value.points].join("/");
		`;
		faux.setResponses([reply(calls(fauxToolCall("codemode", { code }))), reply(fauxAssistantMessage("done"))]);
		await (await opened.root.submit({ type: "input", content: "Grade the saved submission." }, context)).wait(context);
		assert.match(textOf(requests.at(-1)!.find(m => m.role === "toolResult")!), /energyRisk\/jointShock\/correct\/6/);
	} finally {
		await opened.close();
	}
});

import { evaluationCommand, schedule as inputs } from "../src/evaluation/command.ts";
import { mkdirSync } from "node:fs";

// Exercise the reviewed drafts on a fresh definition. Published records stay read-only.
function configured(t:TestContext, arc="energyRisk", designs:Record<string,unknown> = {
	book: JSON.parse(readFileSync("trials/energy/desk.json","utf8")),
}, snapshot = {}) {
	const world = evaluator(t);
	const folder = join(world.dataDir,"definitions");
	mkdirSync(folder);
	const spec = JSON.parse(readFileSync("universes/evaluations/"+arc+".json","utf8"));
	const conditions = arc === "energyRisk"
		? {left:{universe:"book",handleForm:"H2"},right:{universe:"book"}}
		: Object.fromEntries(Object.keys(designs).map(universe=>[universe,{universe}]));
	writeFileSync(join(folder,arc+".json"), JSON.stringify({...spec,snapshot,universes:designs,conditions,repeats:2}));
	world.home.declareBacking("evaluationDefinitions",{location:folder});
	const slots = inputs(world,arc);
	const dispatch = (provider:ReturnType<typeof fauxModels>, id:string) => evaluationCommand(world,provider,{
		arc,ids:[id],backings:{energyRoot:{location:folder}},
	});
	const read = (args:any) => ask(world,arc,"evaluationRun",args).value as any;
	return {world,slots,dispatch,read};
}

async function runAnswer(t:TestContext,provider:ReturnType<typeof fauxModels>) {
	const {slots,dispatch,read} = configured(t);
	const slot = slots[1];
	await dispatch(provider,slot.id)(slot);
	return {...read({id:slot.id}).evidence,trace:read({id:slot.id,view:"attempt"}).trace};
}

test("one answering session sees the reviewed universe and the evaluator grades only its final text", async t => {
	const provider = fauxModels();
	const code = 'return await tools.arc_ask({arc:"energyPortfolioDesk",key:"energyDeskEvidenceV2Guide"})';
	provider.faux.setResponses([
		provider.reply(calls(fauxToolCall("codemode", { code }))),
		provider.reply(fauxAssistantMessage(JSON.stringify(complete))),
	]);
	const result = await runAnswer(t, provider);
	assert.equal(provider.requests.length, 2);
	const first = JSON.stringify(provider.requests[0]);
	assert.match(first, /including FX/);
	assert.doesNotMatch(first, /839134|energyRisk|EN-005/);
	assert.equal(result.asks.length, 1);
	assert.equal(result.asks[0].status, "ok");
	assert.equal(result.responses.length, 2);
	assert.equal(result.answer, JSON.stringify(complete));
	assert.equal(result.grade?.receipt.arc, "energyRisk");
	assert.equal((result.grade?.value as any).points, 6);
});

test("an unreadable response stays distinct from an explicit abstention", async t => {
	const world = evaluator(t);
	for (const answer of ["unfinished {", "null"]) {
		const provider = fauxModels();
		provider.faux.setResponses([provider.reply(fauxAssistantMessage(answer))]);
		const result = await runAnswer(t, provider);
		assert.equal(result.answer, answer);
		assert.equal(provider.requests.length, 1);
		if (answer === "null") assert.equal((result.grade?.value as any).status, "abstained");
		else {
			assert.equal(result.grade, null);
			assert.equal(result.error, "Invalid JSON answer");
		}
	}
});

test("frozen studies expose no executable inputs", t => {
	const world=evaluator(t);
	for(const arc of ["energyRisk","energyTransfer","energyTransfer2"]) {
		assert.throws(()=>inputs(world,arc),/No configurable schedule/);
		assert.equal((ask(world,arc,"evaluationRun").value as any).input,undefined);
	}
	assert.equal(ask(world,"energyRisk","evaluationRun",{id:"../outside"}).status,"error");
});

test("reject altered inputs before dispatch and replay simultaneous duplicates", async t => {
	const {slots,dispatch}=configured(t);
	const input=slots[0], consumer=fauxModels();
	consumer.faux.setResponses([consumer.reply(fauxAssistantMessage("null"))]);
	const evaluate=dispatch(consumer,input.id);
	for (const change of [{ id: "second" }, { revision: "old" }, { handleForm: "H4" },
		{ question: "other" }, { universe: "other" }, { source: "custom" }, { answer: complete }])
		await assert.rejects(evaluate({ ...input, ...change }), /Unauthorized/);
	assert.equal(consumer.requests.length,0);
	const [first,second]=await Promise.all([evaluate(input),evaluate(input)]);
	assert.equal(first.state,"completed");
	assert.deepEqual(second,first);
	assert.deepEqual(await evaluate(input),first);
	assert.equal(consumer.requests.length,1);
});

test("failed snapshot checks persist without sending a question", async t => {
	const {slots,dispatch,read}=configured(t,"energyRisk",undefined,{"missing":"digest"});
	const input=slots[0], consumer=fauxModels();
	const evaluate=dispatch(consumer,input.id);
	assert.equal((await evaluate(input)).state,"failed");
	assert.equal((await evaluate(input)).state,"failed");
	assert.equal(consumer.requests.length,0);
	assert.match(read({id:input.id}).error,/Input changed/);
});

test("a retrieved guide can stay inside codemode while only its length reaches the next request", async t => {
	const provider = fauxModels();
	const code = 'return (await tools.arc_ask({arc:"energyPortfolioDesk",key:"energyDeskEvidenceV2Guide"})).value.length';
	provider.faux.setResponses([provider.reply(calls(fauxToolCall("codemode", {code}))), provider.reply(fauxAssistantMessage("null"))]);
	const result = await runAnswer(t, provider);
	const { actions, requests } = result.trace;
	assert.equal(requests.length, 2);
	const nested = actions.find((a:any) => a.name === "arc_ask")!;
	const guide = (nested.result as any).value;
	assert.match(guide, /synthetic snapshot desk/);
	assert.equal((nested.result as any).receipt, result.asks[0].id);
	assert.equal(nested.parent, actions.find((a:any) => a.name === "codemode")!.id);
	assert.doesNotMatch(JSON.stringify(requests), /synthetic snapshot desk/);
	const delivered = requests[1].find((m:any) => m.role === "toolResult")!;
	assert.match(JSON.stringify(delivered), new RegExp(String(guide.length)));
	assert.equal(delivered.id, nested.parent);
	assert.match(JSON.stringify(requests[0]), /energyPortfolioDesk/);
});

test("inspect one action or request without loading the trace, and rescore through the ordinary key", async t => {
	const {world,slots,dispatch,read:run}=configured(t), consumer = fauxModels();
	const code = 'return (await tools.arc_ask({arc:"energyPortfolioDesk",key:"missing"})).status';
	consumer.faux.setResponses([consumer.reply(calls(fauxToolCall("codemode", {code}))), consumer.reply(fauxAssistantMessage(JSON.stringify(complete)))]);
	const id = slots[0].id;
	await dispatch(consumer,id)(slots[0]);
	const summary = run({id, view:"summary"});
	assert.equal(summary.askErrors, 1);
	assert.equal(summary.requests, 2);
	assert.equal(summary.points, 6);
	assert.equal(summary.actions, 2);
	assert.equal(run({id}).evidence.trace, undefined);
	assert.equal(run({id, view:"action", index:0}).result.status, "unlisted");
	assert.match(JSON.stringify(run({id, view:"request", index:1})), /unlisted/);
	assert.equal(ask(world, "energyRisk", "evaluationRun", {id, view:"request", index:-1}).status, "error");
	assert.deepEqual(ask(world, "energyRisk", "score", run({id, view:"submission"})).value, run({id}).score);
	const { replay } = await import("../trials/energy/replay.ts");
	assert.equal(replay(world, id).verifiedAsks, 1);
	const path = join(world.dataDir, "evaluations", "energyRisk", id, "attempt.json");
	const original = readFileSync(path, "utf8");
	const edited = JSON.parse(original);
	edited.answer.raw = JSON.stringify({ ...complete, stressPnl: -839134.39 });
	writeFileSync(path, JSON.stringify(edited));
	assert.throws(() => replay(world, id), /Changed grade input/);
	const corrupted = JSON.parse(original);
	corrupted.trace.actions[0].args.key = "other";
	writeFileSync(path, JSON.stringify(corrupted));
	assert.throws(() => replay(world, id), /other/);
	assert.equal(consumer.requests.length, 2);
});

test("compare compatible attempts, count cached input once, and withhold deltas for mismatches", async t => {
	const {world,slots,dispatch,read}=configured(t);
	const [left,right]=slots;
	for (const slot of [left,right]) {
		const id=slot.id;
		const provider = fauxModels();
		const message = fauxAssistantMessage(id === left.id ? "null" : JSON.stringify(complete));
		provider.faux.setResponses([provider.reply(message)]);
		await dispatch(provider,id)(slot);
		const path = join(world.dataDir, "evaluations", "energyRisk", id, "attempt.json");
		const saved = JSON.parse(readFileSync(path, "utf8"));
		// The faux provider estimates its own counts. Supply known cache and reasoning splits.
		Object.assign(saved.responses[0].usage, { input: 5, cacheRead: id === left.id ? 10 : 3, cacheWrite: 1, output: 4, reasoning: 2 });
		writeFileSync(path, JSON.stringify(saved));
	}
	const compare = () => read({ view:"compare", id:left.id, other:right.id });
	assert.equal(read({view:"list"}).length, 2);
	assert.equal(compare().left.inputTokens, 16);
	assert.equal(compare().right.outputTokens, 4);
	assert.equal(compare().delta.inputTokens, -7);
	assert.equal(compare().delta.points, 6);
	const path = join(world.dataDir, "evaluations", "energyRisk", right.id, "attempt.json");
	const saved = JSON.parse(readFileSync(path, "utf8"));
	saved.revision = "changed";
	writeFileSync(path, JSON.stringify(saved));
	assert.deepEqual(compare().mismatches, ["revision"]);
	assert.equal(compare().delta, null);
});

test("a failed script with no retrieval stays visible even when the model returns a valid abstention", async t => {
	const {world,slots,dispatch,read}=configured(t);
	const [left,right]=slots;
	for (const slot of [left,right]) {
		const provider = fauxModels();
		const fail = calls(fauxToolCall("codemode", {code:'throw new Error("failed before retrieval")'}));
		provider.faux.setResponses([...(slot === left ? [provider.reply(fail)] : []), provider.reply(fauxAssistantMessage("null"))]);
		await dispatch(provider,slot.id)(slot);
	}
	const comparison = read({ id:left.id, view:"compare", other:right.id });
	assert.equal(comparison.left.status, "abstained");
	assert.equal(comparison.left.asks, 0);
	assert.equal(comparison.left.toolErrors, 1);
	assert.equal(comparison.delta, null);
	assert.deepEqual(comparison.mismatches, ["tool failure before retrieval"]);
});

for (const round of ["firstStudy", "followup"] as const) {
	test(`${round} crosses withheld questions with both reviewed designs in reverse order`, async t => {
		const studies = await import("../trials/energy/transfer/study.ts");
		const { schedule, universe } = studies;
		const study = studies[round];
		const { revision, arc } = study;
		const { replay } = await import("../trials/energy/replay.ts");
		const original = evaluator(t);
		const plan = ask(original, arc, "evaluationRun").value as any;
		assert.equal(plan.revision, revision);
		assert.deepEqual(plan.questions, study.questions);
		assert.deepEqual(plan.universes, study.designs);
		const cells = schedule(study);
		assert.equal(new Set(cells.map(c => c.id)).size, 12);
		const labels = cells.map(c => [c.question, c.universe]);
		assert.deepEqual(labels.slice(0, 6), labels.slice(6).reverse());
		for (const q of plan.questions) for (const design of plan.universes)
			assert.equal(cells.filter(c => c.question === q && c.universe === design).length, 2);

		const {world,slots,dispatch}=configured(t,arc,Object.fromEntries(study.designs.map(d=>[d,JSON.parse(universe(d))])));
		assert.deepEqual(slots.map(s=>[s.question,s.universe]),labels);
		for (const input of slots.slice(0, 2)) {
			const consumer = fauxModels();
			const code = `return await tools.arc_ask({arc:"${arc}", key:"score"})`;
			consumer.faux.setResponses([consumer.reply(calls(fauxToolCall("codemode", { code }))), consumer.reply(fauxAssistantMessage("null"))]);
			const evaluate = dispatch(consumer,input.id);
			await assert.rejects(evaluate({ ...input, handleForm:"H2" }), /Unauthorized/);
			await assert.rejects(evaluate({ ...input, question:"volatility" }), /Unauthorized/);
			await assert.rejects(evaluate({ ...input, universe:"wrong" }), /Unauthorized/);
			assert.equal((await evaluate(input)).state, "completed");
			const saved = ask(world, arc, "evaluationRun", { id:input.id }).value as any;
			assert.equal(saved.evidence.asks[0].status, "unknown-arc");
			assert.equal(saved.score.possible, 4);
			assert.equal(replay(world, input.id, arc).score, "abstained");
			assert.doesNotMatch(JSON.stringify(consumer.requests[0]), /130812|EN-013|104142|EN-006|energyTransfer/);
			assert.equal(ask(original, "energyRisk", "evaluationRun", {id:input.id}).status, "empty");
		}
	});
}
