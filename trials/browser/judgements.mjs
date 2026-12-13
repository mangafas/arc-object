import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { MemoryStorage } from "@earendil-works/pi-durable";
import { openWorld, closeWorld } from "../../src/core/world.ts";
import { openArc } from "../../src/harness/open.ts";
import { calls, fauxModels, textOf } from "../../test/faux.ts";

async function review(input) {
	const world = openWorld({ dataDir: dir });
	const controller = fauxModels();
	const opened = await openArc({ world, ...controller, storage: new MemoryStorage() });
	try {
		const code = `const saved=await tools.arc_run({input:${JSON.stringify(input)}});
		const read=await tools.arc_ask({arc:"warehouse",key:"judgement",args:{id:"${input.attempt}"}});
		return JSON.stringify(read.value.find(j=>j.id===saved.id));`;
		controller.faux.setResponses([
			controller.reply(calls(fauxToolCall("codemode", { code }))),
			controller.reply(fauxAssistantMessage("done")),
		]);
		await (await opened.root.submit({ type: "input", content: "Review" }, context)).wait(context);
		return JSON.parse(
			textOf(controller.requests[1].find((m) => m.role === "toolResult"))
				.split("Output:\n")
				.at(-1),
		);
	} finally {
		await opened.close();
		closeWorld(world);
	}
}

const { chromium } = await import(process.env.ARC_PLAYWRIGHT || "playwright");
const dir = mkdtempSync(join(tmpdir(), "desk-judge-"));
const env = { ...process.env, ARC_DATA_DIR: dir };
const cli = (...args) => JSON.parse(execFileSync("bin/arc", args, { env, stdio: "pipe" }));
writeFileSync(join(dir, "config"), execFileSync(process.execPath, ["trials/desk/home.ts"]));
cli("sync", join(dir, "config"));
const server = spawn("bin/arc", ["ui", "0"], { env });
let browser;
try {
	const url = String((await once(server.stdout, "data"))[0]).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
	browser = await chromium.launch();
	const page = await browser.newPage({ viewport: { width: 1360, height: 960 } });
	page.setDefaultTimeout(9000);
	const errors = [];
	page.on("pageerror", (e) => errors.push(e.message));
	const arc = "step4Spike",
		id = "spike-96-3daaeae35c01b8df";
	await page.goto(url + "/#/desk/" + arc);
	const count = page.locator('[data-open-count="P/H2"]').first();
	await page
		.locator('[data-attempt="' + id + '"]')
		.first()
		.click();
	await page.locator('.answer[data-id="' + id + '"]').waitFor();
	const form = page.locator("[data-review]");
	await form.waitFor();
	assert.equal(await count.innerText(), "56/72");
	assert.ok(await page.getByRole("button", { name: "Run again", exact: true }).isDisabled());
	await form.getByLabel("Reviewer").fill("Alex");
	await form.locator("select").selectOption("justified abstention");
	await form.getByLabel("Note").fill("Required input was absent.");
	await form.getByRole("button").click();
	await page.locator("[data-judgement]").nth(1).waitFor();
	const saved = cli("ask", arc, "judgement", JSON.stringify({ id }))[1];
	await page.locator('[data-judgement="' + saved.id + '"]').waitFor();
	assert.equal(await count.innerText(), "56/72");
	await page.locator("[data-judge]").selectOption("Alex");
	await page.getByText("57/72", { exact: true }).first().waitFor();
	assert.equal(await count.innerText(), "57/72");
	await page.getByText("1 disagreement", { exact: true }).waitFor();
	await page.getByRole("button", { name: "Run history" }).click();
	await page.getByText(saved.id, { exact: true }).waitFor();
	const [slot] = cli("ask", "warehouse", "evaluationRun", '{"view":"schedule"}');
	cli("run", "warehouse", slot.id, "--max-sessions", "1");
	const [original] = cli("ask", "warehouse", "judgement", JSON.stringify({ id: slot.id }));
	const fields = Object.fromEntries(Object.keys(original.fields).map((k) => [k, "missing"]));
	const agent = await review({
		arc: "warehouse",
		attempt: slot.id,
		action: "review",
		reviewer: "Taylor",
		fields,
		note: "No fields supplied.",
	});
	await page.goto(url + "/#/desk/warehouse");
	await page
		.locator('[data-attempt="' + agent.attempt + '"]')
		.first()
		.click();
	await page.locator('[data-judgement="' + agent.id + '"]').waitFor();
	assert.equal(await page.locator(".answer").getAttribute("data-id"), agent.attempt);
	const again = page.getByRole("button", { name: "Run again", exact: true });
	assert.ok(await again.isDisabled());
	await page.getByLabel("Allow one offline session").check();
	const next = cli("ask", "warehouse", "evaluationRun", JSON.stringify({ view: "again", id: slot.id }));
	await again.click();
	await page.locator('.answer[data-id="' + next.id + '"]').waitFor();
	assert.equal(cli("ask", "warehouse", "evaluationRun", '{"view":"list"}').length, 2);
	console.log("Codemode and desk", agent.id, agent.attempt, "→ new attempt", next.id);
	assert.deepEqual(errors, []);
	console.log(id, saved.id, "56/72 → 57/72 · 1 disagreement · Run again disabled");
} finally {
	server.kill();
	await browser?.close();
	rmSync(dir, { recursive: true, force: true });
}
