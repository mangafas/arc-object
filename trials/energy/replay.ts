import assert from "node:assert/strict";
import { ask, canonical, fingerprint, render, type Answer } from "../../src/core/ask.ts";
import type { Receipt } from "../../src/core/receipts.ts";
import type { Args, Json } from "../../src/core/runners.ts";
import { closeWorld, type World } from "../../src/core/world.ts";
import { openEvaluator } from "../../src/evaluation/open.ts";

export function replay(world: World, id: string, arc = "energyRisk") {
	function read(view?: string, index?: number) {
		const result = ask(world, arc, "evaluationRun", { id, ...(view && { view }), ...(index !== undefined && { index }) });
		assert.equal(result.status, "ok", result.receipt.error ?? id);
		return result.value;
	}
	const saved = read() as unknown as { score: Json; evidence: { grade: Answer; asks: Receipt[]; definition: Answer } };
	const summary = read("summary") as { actions: number | null; payloads: number | null };
	const submission = read("submission") as Args;
	const grade = ask(world, arc, "score", submission);
	assert.equal(grade.status, "ok", grade.receipt.error);
	assert.deepEqual(grade.value, saved.score, "Saved score differs from replay");
	assert.deepEqual(grade.value, saved.evidence.grade.value);
	for (const field of ["source", "input", "output"] as const)
		assert.equal(grade.receipt[field], saved.evidence.grade.receipt[field], "Changed grade " + field);
	assert.equal((grade.value as Args).revision, (saved.evidence.definition.value as Args).revision);

	const receipts = new Map(saved.evidence.asks.map(r => [r.id, r]));
	if (summary.actions !== null) {
		for (let i = 0; i < summary.actions; i++) {
			const action = read("action", i) as { name: string; args: Args; result: Args };
			if (action.name !== "arc_ask" || !action.result?.receipt) continue;
			const receipt = receipts.get(String(action.result.receipt));
			assert.ok(receipt, "Missing or duplicate receipt");
			assert.equal(action.args.key, receipt.key);
			assert.equal(action.args.arc, receipt.arc);
			assert.equal(action.result.status, receipt.status);
			assert.equal(fingerprint(canonical({ arc: receipt.arc, args: action.args.args ?? {} })), receipt.input);
			if (receipt.output) assert.equal(fingerprint(render(action.result.value)), receipt.output);
			receipts.delete(receipt.id);
		}
		assert.equal(receipts.size, 0, "Missing recorded retrieval");
	}
	for (let i = 0; i < (summary.payloads ?? 0); i++) {
		const body = read("payload", i) as { request: number; outputs: { id: string; text: string }[] };
		const messages = read("request", body.request) as { role: string; id: string; blocks: string[] }[];
		const expected = messages.filter(m => m.role === "toolResult").map(m => ({
			id: m.id.split("|")[0], text: m.blocks.join("\n"),
		}));
		assert.deepEqual(body.outputs, expected, "Provider tool text differs from Pi request " + body.request);
	}
	return { id, score: (grade.value as Args).status, verifiedAsks: summary.actions === null ? null : saved.evidence.asks.length, verifiedPayloads: summary.payloads };
}

if (import.meta.main) {
	const world = openEvaluator("data/energy-evaluator");
	try {
		for (const id of process.argv.slice(2)) console.log(replay(world, id));
	} finally {
		closeWorld(world);
	}
}
