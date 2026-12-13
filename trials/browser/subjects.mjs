import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { chromium } = await import(process.env.ARC_PLAYWRIGHT || "playwright");
const dir = mkdtempSync(join(tmpdir(), "arc-subjects-"));
const env = { ...process.env, ARC_DATA_DIR: dir };
const cli = (...args) => JSON.parse(execFileSync("bin/arc", args, { env, stdio: ["ignore", "pipe", "pipe"] }));
const file = JSON.parse(readFileSync("home.json", "utf8"));
file.populations = { evaluations: file.populations.evaluations };
const config = join(dir, "home.json");
writeFileSync(config, JSON.stringify(file));
cli("sync", config);
const server = spawn("bin/arc", ["ui", "0"], { env });
let browser;
try {
	const url = String((await once(server.stdout, "data"))[0]).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
	browser = await chromium.launch();
	const page = await browser.newPage();
	page.on("pageerror", console.error);
	page.setDefaultTimeout(8000);
	await page.goto(url + "/#/experiments");
	await page.getByText("Warehouse access", { exact: true }).first().waitFor();
	const runs = () => cli("ask", "warehouse", "evaluationRun", '{"view":"list"}');
	assert.deepEqual(runs(), []);
	const summary = page.locator(".task-list summary").filter({ hasText: "Runs" });
	await summary.click();
	await page.getByRole("button", { name: /Run offline.*guide/ }).click();
	await page.locator(".task-list p").filter({ hasText: "completed" }).waitFor({ state: "visible" });
	const status = await page.locator(".task-list p").filter({ hasText: "completed" }).innerText();
	assert.match(status, /completed.*Session limit 1.*input tokens/);
	assert.equal(runs().length, 1);
	console.log("Warehouse access · 0 runs →", status);
} finally {
	server.kill();
	await browser?.close();
	rmSync(dir, { recursive: true, force: true });
}
