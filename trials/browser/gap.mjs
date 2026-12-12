/** Omit the whole Pi archive in a disposable read-only view of the real inputs. */
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { MemoryStorage } from "@earendil-works/pi-durable";
import { closeWorld, openWorld } from "../../src/core/world.ts";
import { openArc } from "../../src/harness/open.ts";
import { calls, fauxModels, textOf } from "../../test/faux.ts";

const { chromium } = await import(process.env.ARC_PLAYWRIGHT || "playwright");
const output = resolve(process.env.ARC_SCREENSHOTS || "data/round2/browser");
mkdirSync(output, {recursive:true});
const tmp = mkdtempSync(join(tmpdir(), "arc-gap-"));
const root = process.env.ARC_SPIKE_ROOT || join(homedir(), "code/arc-core/tools/arc-object");
for (const file of ["results/runs.jsonl", "eval/tasks.json", "src/eval/score.ts"]) {
	mkdirSync(dirname(join(tmp, file)), {recursive:true});
	symlinkSync(resolve(root, file), join(tmp, file));
}
process.env.ARC_SPIKE_ROOT = tmp;
process.env.ARC_DATA_DIR = join(tmp, "data");
const config = join(tmp, "desk.json");
writeFileSync(config, execFileSync(process.execPath, ["--disable-warning=ExperimentalWarning", "trials/desk/home.ts"]));
execFileSync("bin/arc", ["sync", config]);
const server = spawn("bin/arc", ["ui", "0"]);
const world = openWorld();
const {faux, models, agent, requests, reply} = fauxModels();
const opened = await openArc({world, models, agent, storage:new MemoryStorage()});
let browser;
try {
	const url = String((await once(server.stdout, "data"))[0]).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
	browser = await chromium.launch();
	const page = await browser.newPage();
	await page.goto(url);
	const response = page.waitForResponse(r => r.url().endsWith("/api/ask") && r.request().postDataJSON().key === "observation");
	await page.getByRole("button", {name:"See the 6 questions →"}).click();
	await page.locator("[data-attempt]").first().click();
	const res = await response;
	const request = res.request().postDataJSON();
	const ui = await res.json();
	await page.getByText("Trace unavailable", {exact:false}).waitFor();
	await page.locator(".answer").getByText("Actual delivery cannot be verified.", {exact:false}).waitFor();
	assert.doesNotMatch(await page.locator(".answer").innerText(), /The model received precomputed/);
	await page.screenshot({path:join(output, "gap.png"), fullPage:true});
	const cli = spawnSync("bin/arc", ["ask", request.arc, request.key, JSON.stringify(request.args)], {encoding:"utf8"});
	assert.deepEqual(JSON.parse(cli.stdout), ui.value);
	assert.equal(ui.value.trace.status, "unavailable");
	assert.equal(ui.value.item.record.answer, "35555");
	assert.equal(ui.value.trace.delivered, undefined);
	const code = `return (await tools.arc_ask(${JSON.stringify(request)})).receipt`;
	faux.setResponses([reply(calls(fauxToolCall("codemode", {code}))), reply(fauxAssistantMessage("done"))]);
	await (await opened.root.submit({type:"input",content:"Inspect trace availability."}, context)).wait(context);
	const id = textOf(requests[1].find(m => m.role === "toolResult")).split("Output:\n").at(-1).trim();
	const receipt = JSON.parse(cli.stderr);
	assert.equal(world.receipts.get(id).output, ui.receipt.output);
	assert.equal(receipt.output, ui.receipt.output);
	console.log(JSON.stringify({id:request.args.id, gap:ui.value.trace.gap, answer:ui.value.item.record.answer,
		cli:receipt.id, ui:ui.receipt.id, arc:id, output:receipt.output}, null, 2));
} finally {
	await browser?.close();
	server.kill();
	await opened.close();
	closeWorld(world);
	rmSync(tmp, {recursive:true, force:true});
}
