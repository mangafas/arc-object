/** Cross-check published findings against their reviewed records in a new local home. */
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { chromium } = await import(process.env.ARC_PLAYWRIGHT || "playwright");
const data = mkdtempSync(join(tmpdir(), "review-"));
const env = {...process.env, ARC_DATA_DIR:data};
const cli = (...args) => JSON.parse(execFileSync("bin/arc", args, {env, stdio:"pipe"}));
const config = join(data, "desk.json");
const declarations = JSON.parse(execFileSync(process.execPath, ["trials/desk/home.ts"]));
const {studies, ...initial} = declarations.populations;
writeFileSync(config, JSON.stringify({...declarations,populations:initial}));
cli("sync",config);
const before = cli("ask","step4Spike","experiment");
assert.deepEqual([before.totals.correct,before.totals.scheduled],[344,360]);
assert.equal(before.kind,"historical");
writeFileSync(config, JSON.stringify(declarations));
cli("sync",config);
assert.deepEqual(cli("ask","step4Spike","experiment"),before);
const arcs = cli("ask","home","find",JSON.stringify({key:"experiment"}));
const files = readdirSync("universes/study").filter(name => name.endsWith(".json"));
assert.ok(files.length);
const server = spawn("bin/arc", ["ui","0"], {env});
let browser;
try {
	const url = String((await once(server.stdout, "data"))[0]).match(/http:\/\/127\.0\.0\.1:\d+/)[0];
	browser = await chromium.launch();
	const page = await browser.newPage();
	page.setDefaultTimeout(6000);
	const commands = [], errors = [];
	page.on("request", r => {if (r.url().endsWith("/api/run")) commands.push(r.url());});
	page.on("pageerror", e => errors.push(e.message));
	for (const file of files) {
		const id = file.slice(0,-5);
		const raw = readFileSync(join("universes/study", file));
		const study = JSON.parse(raw);
		assert.ok(arcs.includes(id));
		const summary = cli("ask",id,"experiment");
		assert.equal(summary.snapshot,createHash("sha256").update(raw).digest("hex"));
		assert.equal(summary.totals.correct,null);
		assert.equal(summary.totals.scheduled,study.attempts.length);
		await page.goto(url);
		await page.getByRole("button",{name:"Experiments",exact:true}).click();
		await page.getByRole("link",{name:"Desk reviews"}).click();
		await page.getByRole("button",{name:study.question,exact:false}).first().click();
		await page.getByRole("heading",{name:study.question,exact:true}).waitFor();
		const buttons = page.locator("#desk [data-attempt]");
		await buttons.first().waitFor();
		const ids = await buttons.evaluateAll(items=>items.map(b=>b.dataset.attempt));
		assert.deepEqual(ids.slice().sort(),study.attempts.map(a=>a.id).sort());
		const checks = study.attempts.map(a => a.status);
		if (checks.some(s => s !== "pass")) assert.notEqual(study.attempts.find(a=>a.id===ids[0]).status,"pass");
		for (const width of [1360,390]) {
			await page.setViewportSize({width,height:width===390?844:960});
			const fits = async () => assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
			await fits();
			const capture = async name => {
				if (process.env.ARC_SCREENSHOTS) await page.screenshot({path:join(process.env.ARC_SCREENSHOTS,id+"-"+name+"-"+width+".png")});
			};
			await capture("findings");
			for (const [i,obs] of ids.entries()) {
				const original = study.attempts.find(a => a.id === obs);
				const response = page.waitForResponse(r => r.url().endsWith("/api/ask") && r.request().postDataJSON().key === "observation");
				await buttons.nth(i).click();
				const {value} = await (await response).json();
				assert.equal(value.snapshot,summary.snapshot);
				assert.equal(value.item.id,obs);
				const card = page.locator("#desk .answer");
				await card.waitFor();
				assert.equal(await card.getAttribute("data-id"),obs);
				assert.equal(await card.getAttribute("data-status"),original.status);
				for (const s of [original.reference,original.answer,original.dissent,...original.evidence].filter(Boolean))
					assert.ok((await card.textContent()).includes(s),obs+" missing evidence");
				await fits();
				if (i === 0) {
					await capture("finding");
					assert.deepEqual(cli("ask",id,"observation",JSON.stringify({id:obs})),value);
				}
				await page.goBack();
				await buttons.first().waitFor();
			}
		}
		console.log(id,summary.version,summary.snapshot,ids);
	}
	assert.deepEqual(commands,[]);
	assert.deepEqual(errors,[]);
	assert.deepEqual(cli("ask","workbench","localRun").runs,[]);
	console.log("Historical representation unchanged. All finding records reachable. No commands.");
} finally {
	await browser?.close();
	server.kill();
	rmSync(data,{recursive:true,force:true});
}
