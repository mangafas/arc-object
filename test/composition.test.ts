import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { MemoryStorage } from "@earendil-works/pi-durable";
import { ask } from "../src/core/ask.ts";
import { readHomeFile, sync } from "../src/core/sync.ts";
import { closeWorld, openWorld } from "../src/core/world.ts";
import { openArc } from "../src/harness/open.ts";
import { calls, fauxModels, textOf } from "./faux.ts";

const views = runInNewContext(readFileSync("src/ui/views.js", "utf8") + "\ndeskViews");

test("the same scheduled result alone, in a comparison and in a resumed run", async t => {
	const root = mkdtempSync(join(tmpdir(), "composition-"));
	const dataDir = join(root, "data");
	const world = openWorld({dataDir});
	t.after(() => { closeWorld(world); rmSync(root, {recursive:true, force:true}); });
	const src = join(root, "src");
	const study = join(root, "universes/study");
	mkdirSync(study, {recursive:true});
	mkdirSync(join(src, "runs"), {recursive:true});
	for (const folder of ["desk", "evidence"]) symlinkSync(resolve("src", folder), join(src, folder));
	// Substitute the local ledger, keeping the real keys, renderer and three clients.
	writeFileSync(join(src, "runs/read.py"), `import json
def read_run(id):
    assert id == "fern"
    with open("run.json") as f: return json.load(f)
`);
	const local = "trial.fern";
	const markup = '<img src=x onerror="alert(1)">';
	const first = {id:"a-1", run:1, task:"q", question:"Will it fit?", condition:"Porch", status:"incorrect",
		answer:markup, reference:"Yes", wallMs:320, evidence:["calls/a-1", "exact/1"]};
	const run = {title:"Capacity", question:"What fits?", state:"interrupted", snapshot:"start", scheduled:4,
		conditions:["Porch","Attic","Shed"], attempts:[first,
			{...first, id:"a-2", run:2, status:"pending", answer:null, wallMs:null, evidence:[]},
			{...first, id:"b", condition:"Attic", status:"pending", answer:null, wallMs:null, evidence:[]},
			{...first, id:"c", condition:"Shed", status:"pending", answer:null, wallMs:null, evidence:[]}]};
	const save = () => writeFileSync(join(src, "run.json"), JSON.stringify(run));
	save();
	const review = {title:"Review", question:"Does it work?", state:"closed", version:"v2", conditions:["Checks"],
		snapshot:"candidate", attempts:[
			{id:"j1", run:1, task:"read", question:"Was it clear?", condition:"Checks", status:"partial",
				answer:markup, reference:"Understood", evidence:["session/1"], dissent:"Reviewer disagreed"},
			{id:"j2", run:1, task:"return", question:"Did they return?", condition:"Checks", status:"missing"}]};
	const publish = () => writeFileSync(join(study, "review.json"), JSON.stringify(review));
	publish();
	const file = readHomeFile("home.json");
	sync(world, {keys:{experiment:file.keys!.experiment, observation:file.keys!.observation},
		backings:{deskSources:{location:src}, study:{location:study}, step4Subjects:file.backings!.step4Subjects},
		populations:{study:{backing:"study", ids:"*.json", keys:["experiment","observation"]},
			step4:{backing:"step4Subjects", ids:"*.md", keys:["experiment","observation"]}}});
	world.home.ensure(local);
	world.home.setKeys(local, ["experiment", "observation"]);
	const env = {...process.env, ARC_DATA_DIR:dataDir};
	const server = spawn("bin/arc", ["ui", "0"], {env});
	t.after(() => { server.kill(); });
	const origin = String((await once(server.stdout, "data"))[0]).match(/http:\/\/127\.0\.0\.1:\d+/)![0];
	const {faux, models, agent, requests, reply} = fauxModels();
	const opened = await openArc({world, storage:new MemoryStorage(), models, agent, hold:["home"]});
	t.after(() => opened.close());

	async function parity(arc: string, key: string, args = {}) {
		const req = JSON.stringify({arc,key,args});
		const answer = await (await fetch(origin + "/api/ask", {
			method:"POST", headers:{origin,"content-type":"application/json"}, body:req,
		})).json();
		assert.equal(answer.status, "ok", answer.receipt?.error);
		const cli = spawnSync("bin/arc", ["ask", arc, key, JSON.stringify(args)], {env,encoding:"utf8"});
		assert.equal(cli.status, 0, cli.stderr);
		assert.deepEqual(JSON.parse(cli.stdout), answer.value);
		const code = "return (await tools.arc_ask(" + req + ")).receipt";
		faux.setResponses([reply(calls(fauxToolCall("codemode", {code}))), reply(fauxAssistantMessage("done"))]);
		await (await opened.root.submit({type:"input",content:"Inspect."}, context)).wait(context);
		const receipt = textOf(requests.at(-1)!.filter(m => m.role === "toolResult").at(-1)!).split("Output:\n").at(-1)!.trim();
		assert.equal(world.receipts.get(receipt)!.output, answer.receipt.output);
		return answer.value;
	}

	const interrupted = await parity(local, "experiment");
	assert.equal(interrupted.state, "interrupted");
	assert.deepEqual([interrupted.totals.attempted, interrupted.totals.scheduled], [1,4]);
	const alone = await parity(local, "observation", {id:first.id});
	const pending = await parity(local, "observation", {id:"b"});
	assert.match(views.answer(pending), /Pending[\s\S]*No answer recorded/);
	assert.match(views.evidence(pending), /No supporting evidence/);
	assert.match(views.answer({}), /Missing record/);
	run.snapshot = "finished";
	run.state = "completed";
	for (const slot of run.attempts.slice(1)) Object.assign(slot, {status:"correct", answer:"Yes", wallMs:20});
	save();
	const finished = await parity(local, "experiment", {query:"a-1"});
	assert.deepEqual([finished.totals.attempted, finished.totals.correct, finished.totals.wall_ms], [4,3,380]);
	assert.deepEqual([finished.pairTotals.attempted, finished.scopeCounts], [3,{all:1,failed:1,recurring:0}]);
	const porch = finished.questions[0].groups[0];
	assert.deepEqual([porch.attempted, porch.correct, porch.failed, porch.wall_ms, porch.input, porch.estimated_usd],
		[2, 1, 1, 340, null, null]);
	assert.equal(finished.totals.input, null);
	assert.equal(finished.totals.estimated_usd, null);
	assert.notEqual(finished.snapshot, alone.snapshot);
	const again = await parity(local, "observation", {id:finished.questions[0].groups[0].attempts[0].id});
	const peer = await parity(local, "observation", {id:finished.rows[0].right.attempts[0].id});
	assert.equal(again.snapshot, peer.snapshot);
	assert.deepEqual(again.item, alone.item);
	assert.equal(again.item.record.wall_ms, 320);
	const before = world.receipts.all().length;
	const html = views.answer(alone);
	assert.match(html, /data-id="a-1".*data-status="incorrect"/);
	assert.match(html, /&lt;img/);
	assert.doesNotMatch(html + views.evidence(alone), /<img/);
	assert.match(views.evidence(again), /calls\/a-1/);
	assert.equal([again, peer].map(views.answer).join(""), html + views.answer(peer));
	assert.equal(views.outcome(finished) + views.answer(again), views.outcome(finished) + html);
	assert.equal(world.receipts.all().length, before);

	const checks = await parity("review", "experiment");
	assert.equal(checks.right, null);
	assert.deepEqual([checks.totals.correct, checks.totals.failed, checks.totals.scheduled], [null,null,2]);
	assert.doesNotMatch(views.outcome(checks), /matched/);
	const finding = await parity("review", "observation", {id:"j1"});
	assert.match(views.answer(finding), /Partial[\s\S]*Reviewer disagreed[\s\S]*session\/1/);
	assert.match(views.answer(await parity("review", "observation", {id:"j2"})), /Missing record[\s\S]*No supporting evidence/);
	assert.equal(ask(world, "review", "observation", {id:"a-1"}).status, "error");
	review.attempts[0].answer = "updated";
	publish();
	assert.notEqual((await parity("review", "experiment")).snapshot, finding.snapshot);
	review.attempts[1].id = "j1";
	publish();
	assert.equal(ask(world, "review", "experiment").status, "error");
});
