/** Real CLI vs a fresh Pi Durable conversation. The provider scripts the call, never the results. */
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { MemoryStorage, ProviderDoc } from "@earendil-works/pi-durable";
import { closeWorld, openWorld } from "../../src/core/world.ts";
import { openArc } from "../../src/harness/open.ts";
import { calls, fauxModels, textOf } from "../../test/faux.ts";

const dataDir = mkdtempSync(join(process.env.ARC_DESK_CAPTURE || tmpdir(), "arc-desk-"));
const env = { ...process.env, ARC_DATA_DIR: dataDir };
const config = join(dataDir, "desk.json");
writeFileSync(config, execFileSync(process.execPath, ["--disable-warning=ExperimentalWarning", "trials/desk/home.ts"]));
execFileSync("bin/arc", ["sync", config], { env });
const world = openWorld({ dataDir });
const { faux, models, agent, requests, reply } = fauxModels();
const opened = await openArc({ world, storage: new MemoryStorage(), models, agent, hold: ["home"] });
try {
	const session = (await opened.harness.snapshot(ProviderDoc, opened.root.id, context))!.sessionId;
	const cli = (arc: string, key: string, args = {}) => {
		const r = spawnSync("bin/arc", ["ask", arc, key, JSON.stringify(args)], { env, encoding: "utf8" });
		assert.equal(r.status, 0, r.stderr);
		return { value: JSON.parse(r.stdout), receipt: JSON.parse(r.stderr) };
	};
	const key = cli("home", "find", { query: "Eval Desk" }).value.find((k: any) => k.match === "meaning").id;
	const [arc] = cli("home", "find", { key:"spikeGuide" }).value;
	const report = cli(arc, key, { scope: "recurring" });
	const id = report.value.rows[0].left.attempts[0].id;
	const evidence = cli(arc, "observation", { id });
	const code = `
		const find = async args => (await tools.arc_ask({ arc: "home", key: "find", args })).value;
		const key = (await find({query:"Eval Desk"})).find(k => k.match === "meaning").id;
		const [arc] = await find({key:"spikeGuide"});
		const {value:r, receipt:summary} = await tools.arc_ask({arc,key,args:{scope:"recurring"}});
		const id = r.rows[0].left.attempts[0].id;
		const {value:d, receipt:detail} = await tools.arc_ask({arc,key:"observation",args:{id}});
		return JSON.stringify({arc,key,id,summary,detail, correct:r.totals.correct, attempted:r.totals.attempted,
			tasks:r.rows.map(x=>x.task), answer:d.item.record.answer, expected:d.item.record.expected,
			line:d.item.line, entry:d.trace.systemEntry, delivered:d.trace.delivered, gap:d.trace.gap,
			preview:d.replay.rerun});
	`;
	faux.setResponses([reply(calls(fauxToolCall("codemode", { code }))), reply(fauxAssistantMessage("done"))]);
	const sub = await opened.root.submit({ type: "input", content: "Investigate recurring failures and what a repeat needs." }, context);
	assert.equal((await sub.wait(context)).status, "done");
	const tool = textOf(requests[1].find(m => m.role === "toolResult")!);
	const result = JSON.parse(tool.split("Output:\n").at(-1)!);
	for (const [receipt, other] of [[result.summary, report.receipt], [result.detail, evidence.receipt]]) {
		assert.notEqual(receipt, other.id);
		assert.deepEqual(world.links.out(receipt, "during"), [session]);
		const r = world.receipts.get(receipt)!;
		assert.deepEqual([r.input, r.source, r.output], [other.input, other.source, other.output]);
	}
	assert.equal(world.links.in(session, "during").length, 4);
	assert.deepEqual([result.arc, result.key, result.id, result.correct, result.attempted], [arc, key, id, 344, 360]);
	assert.deepEqual(result.tasks, ["adapt-1", "adapt-2", "adapt-3", "adapt-4", "adapt-5"]);
	assert.deepEqual([result.line, result.entry, result.answer, result.expected], [91, 11, "35555", "1635"]);
	assert.match(result.delivered, /textSize · source/);
	assert.match(result.gap, /unavailable/);
	assert.deepEqual(cli(arc, key, { scope: "recurring" }).value, report.value);
	console.log(JSON.stringify({ home: process.env.ARC_DESK_CAPTURE ? dataDir : undefined, session, cli: evidence.receipt.id, output: evidence.receipt.output, ...result }, null, 2));
} finally {
	await opened.close();
	closeWorld(world);
	if (!process.env.ARC_DESK_CAPTURE) rmSync(dataDir, { recursive: true, force: true });
}
