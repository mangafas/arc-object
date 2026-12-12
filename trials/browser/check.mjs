/** Offline acceptance with Chromium. Use the checkout under test as cwd. */
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { MemoryStorage } from "@earendil-works/pi-durable";
import { closeWorld, openWorld } from "../../src/core/world.ts";
import { openArc } from "../../src/harness/open.ts";
import { calls, fauxModels, textOf } from "../../test/faux.ts";

const { chromium } = await import(process.env.ARC_PLAYWRIGHT || "playwright");
const output = resolve(process.env.ARC_SCREENSHOTS || "data/desk-evidence");
mkdirSync(output, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "arc-browser-"));
const keys = join(tmp, "keys");
const env = { ...process.env, ARC_DATA_DIR: join(tmp, "data"), ARC_KEYS_DIR: keys };
cpSync("keys", keys, { recursive: true });
const config = join(tmp, "desk.json");
function sync(file) {
	writeFileSync(config, JSON.stringify(file));
	execFileSync("bin/arc", ["sync", config], { env });
}
const file = JSON.parse(execFileSync(process.execPath, ["--disable-warning=ExperimentalWarning", "trials/desk/home.ts"]));
for (const b of Object.values(file.backings)) b.location = resolve(b.location);
sync(file);
const server = spawn("bin/arc", ["ui", "0"], { env });
let browser;
try {
	const url = String((await once(server.stdout, "data"))[0]).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
	browser = await chromium.launch();
	const page = await browser.newPage({ viewport: { width: 1360, height: 960 } });
	page.setDefaultTimeout(6000);
	const errors = [];
	page.on("pageerror", e => errors.push(e.message));
	const asks = [];
	page.on("response", async res => {
		if (res.url().endsWith("/api/ask")) asks.push(await res.json());
	});
	const button = name => page.getByRole("button", { name, exact: true });
	const screen = name => page.screenshot({ path: join(output, name + ".png"), fullPage: true });
	const wait = text => page.getByText(text, { exact: false }).first().waitFor();
	const attempt = button("adapt-1 P/H2 repeat 1 failed");
	await page.goto(url);
	await attempt.waitFor();
	await wait("344 / 360");
	assert.equal(await page.locator("#desk .matrix .row:not(.labels)").count(), 6);
	await screen("comparison");
	await page.getByText("Condition guide", {exact:true}).click();
	await wait("P received precomputed representations");
	await button("Recurring").click();
	await page.locator('[data-scope="recurring"][aria-pressed="true"]').waitFor();
	assert.equal(await page.locator("#desk .matrix .row:not(.labels)").count(), 5);
	await page.getByLabel("Right condition").selectOption({label: "C/H3"});
	await button("adapt-1 C/H3 repeat 1 correct").waitFor();
	await attempt.focus();
	await page.keyboard.press("Enter");
	await wait("Delivered context");
	assert.equal(await page.locator("#desk h1").evaluate(el => el === document.activeElement), true);
	const detail = asks.find(a => a.receipt?.key === "observation");
	assert.equal(detail.value.item.line, 91);
	assert.equal(detail.value.trace.systemEntry, 11);
	await wait("textSize · source");
	await wait("35555");
	await wait("1635");
	await wait("provider wire capture");
	await wait("No authorized budget");
	await screen("observation");
	await page.getByText("Provenance & run log").click();
	await wait("results/runs.jsonl · line 91");
	await page.reload();
	await wait("results/runs.jsonl · line 91");
	await page.goBack();
	await page.locator("#desk .matrix").waitFor();
	await button("adapt-1 C/H3 repeat 1 correct").waitFor();
	assert.equal(await attempt.evaluate(el => document.activeElement === el), true);
	await page.goForward();
	await wait("Delivered context");
	const copy = page.locator("#desk .binding").filter({hasText: "observation"}).first();
	await copy.locator("summary").click();
	const cli = await copy.locator("pre").first().textContent();
	const result = spawnSync("/bin/sh", ["-c", cli], { encoding: "utf8" });
	assert.equal(result.status, 0, result.stderr);
	const receipt = JSON.parse(result.stderr);
	for (const key of ["input", "source", "output"]) assert.equal(receipt[key], detail.receipt[key]);
	assert.notEqual(receipt.id, detail.receipt.id);
	assert.deepEqual(JSON.parse(result.stdout), detail.value);
	await copy.getByText("Source & meaning").click();
	const ask = key => page.locator(".keyrow").filter({ has: page.getByText(key, {exact: true}) }).getByRole("button", {name:"ask", exact:true}).click();
	await ask("markdown");
	await wait("Open one recorded attempt");
	await ask("source");
	await wait("def observation");
	await page.goBack();
	await wait("Delivered context");
	await page.getByText("← Back to comparison").click();
	await attempt.waitFor();
	const query = page.getByRole("searchbox");
	await query.fill("no match ' private");
	await query.press("Enter");
	await wait("No matching tasks");
	assert.doesNotMatch(page.url(), /private/);
	await button("Show all tasks").click();
	await attempt.waitFor();
	await page.setViewportSize({width:390,height:844});
	const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
	await fits();
	await button("Recurring").click();
	await page.locator('[data-scope="recurring"][aria-pressed="true"]').waitFor();
	await screen("mobile");
	await attempt.click();
	await wait("Delivered context");
	await fits();
	await button("adapt-1 C/H3 repeat 2 correct").click();
	await wait("Answer entry");
	await wait("Full tool returns");
	await fits();

	// Extend a running home with a name the clients have never seen.
	const key = "new" + randomUUID(), subject = "subject" + randomUUID();
	const meaning = "Freshly synchronized measurements";
	const markup = "<img src=x onerror=alert(1)> " + "x".repeat(12000);
	const backing = join(tmp, "extra");
	mkdirSync(backing);
	mkdirSync(join(keys, key));
	writeFileSync(join(backing, subject + ".md"), markup);
	writeFileSync(join(keys, key, "source.path"), "{arc}.md");
	writeFileSync(join(keys, key, "meaning.md"), meaning);
	sync({ backings:{ added:{location:backing} }, keys:{ [key]:{type:"markdown", backing:"added"} },
		populations:{ extra:{ backing:"added", ids:"*.md", keys:[key] } } });
	await page.setViewportSize({width:1360, height:960});
	await page.getByText("Arc browser ↗").click();
	await page.locator("#search").fill("synchronized measurements");
	await page.locator("#results").getByText(key).click();
	await page.locator("#view [data-find]").first().click();
	await page.locator("#find-output").getByRole("link").first().click();
	await page.locator("#view").getByText(subject, {exact:true}).waitFor();
	await ask(key);
	await page.locator("pre.out").filter({hasText:"onerror"}).waitFor();
	assert.equal(await page.locator("pre.out img").count(),0);
	assert.equal(await page.locator("pre.out").first().textContent(),markup);
	// Repeat discovery from the same hint in a CLI and a new conversation.
	const cliAsk = (...args) => execFileSync("bin/arc", ["ask", ...args], {env, stdio:["ignore","pipe","pipe"]}).toString();
	const [match] = JSON.parse(cliAsk("home", "find", JSON.stringify({query:"synchronized measurements"})));
	const [id] = JSON.parse(cliAsk("home", "find", JSON.stringify({key:match.id})));
	assert.equal(cliAsk(id, match.id), markup + "\n");
	const world = openWorld({dataDir:env.ARC_DATA_DIR, keysDir:keys});
	const {faux, models, agent, requests, reply} = fauxModels();
	const opened = await openArc({world, storage:new MemoryStorage(), models, agent});
	try {
		const code = `
			const find = async args => (await tools.arc_ask({arc:"home",key:"find",args})).value;
			const [k] = await find({query:"synchronized measurements"});
			const [arc] = await find({key:k.id});
			return (await tools.arc_ask({arc,key:k.id})).receipt;
		`;
		faux.setResponses([reply(calls(fauxToolCall("codemode", {code}))), reply(fauxAssistantMessage("done"))]);
		await (await opened.root.submit({type:"input",content:"Inspect synchronized measurements."},context)).wait(context);
		const receiptId = textOf(requests[1].find(m => m.role === "toolResult")).split("Output:\n").at(-1).trim();
		const recorded = world.receipts.get(receiptId);
		assert.equal(recorded.arc, id);
		assert.equal(recorded.key, match.id);
		assert.equal(recorded.output, asks.find(a => a.receipt?.key === key).receipt.output);
	} finally { await opened.close(); closeWorld(world); }
	assert.deepEqual(errors, []);
	console.log({ browser: browser.version(), id: detail.value.item.id, ui: detail.receipt.id, cli: receipt.id,
		output: receipt.output, newKey: key, subject, screenshots: output });
} finally {
	await browser?.close();
	server.kill();
	rmSync(tmp, {recursive:true, force:true});
}
