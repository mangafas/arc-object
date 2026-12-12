import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxToolCall } from "@earendil-works/pi-ai";
import { MemoryStorage, ProviderDoc } from "@earendil-works/pi-durable";
import type { Answer } from "../src/core/ask.ts";
import { openArc } from "../src/harness/open.ts";
import { calls, fauxModels, textOf } from "./faux.ts";
import { fixture } from "./fixture.ts";

type Request = { arc: string; key: string; args?: object; source?: string };
type Client = (request: Request) => Promise<Answer>;

function comparable({ status, value, receipt: r }: Answer) {
	return { status, value, arc: r.arc, key: r.key, source: r.source, input: r.input, output: r.output, variant: r.variant, error: r.error };
}

test("a live UI, CLI and fresh codemode session discover and follow a newly synced key", async (t) => {
	const f = fixture();
	t.after(() => f.close());
	const { world, dir } = f;
	const keys = join(dir, "keys");
	const config = join(dir, "home.json");
	// No real harness is reachable from these child processes.
	symlinkSync(process.execPath, join(dir, "node"));
	writeFileSync(join(dir, "pi"), '#!/bin/sh\nfor arg do :; done\nprintf %s "$arg"\n', { mode: 0o755 });
	const env = { ...process.env, PATH: dir, ARC_KEYS_DIR: keys, ARC_DATA_DIR: join(dir, "data") };
	const command = ["--disable-warning=ExperimentalWarning", "src/cli.ts"];
	const run = (...args: string[]) => spawnSync(process.execPath, [...command, ...args], { env, encoding: "utf8" });
	const server = spawn(process.execPath, [...command, "ui", "0"], { env });
	t.after(() => { server.kill(); });
	const url = String((await once(server.stdout, "data"))[0]).match(/http:\/\/127\.0\.0\.1:\d+/)![0];
	const page = await (await fetch(url)).text();
	assert.match(page, /data-ask/);
	assert.match(page, /requestCopy/);
	const script = page.split("<script>")[1].split("</script>")[0];
	const uiHelpers = runInNewContext(script.slice(0, script.indexOf("document.addEventListener")) + "\noverviewData = config; ({requestCopy, renderAnswer})", {config: await (await fetch(url + "/api/overview")).json()});
	const decode = (s: string) => s.replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
	const get = async (path: string) => (await fetch(url + "/api/" + path)).json();
	const post = (request: Request, origin = url) => fetch(url + "/api/ask", {
		method: "POST", headers: { "content-type": "application/json", origin }, body: JSON.stringify(request),
	});
	const key = "k" + randomUUID();
	const subject = "r" + randomUUID();
	assert.equal((await get("overview")).keys.some((item: any) => item.key === key), false);
	const backing = join(dir, "observations.sqlite3");
	const db = new DatabaseSync(backing);
	db.exec(`
		create table trials (run, id, result, ms);
		insert into trials values ('${subject}', 'try1', 'fail', 10), ('${subject}', 'try2', 'fail', 22), ('${subject}', 'try3', 'pass', 5);
	`);
	db.close();
	const meaning = "Inspect trial outcomes by result. Pass result, limit, offset and label. Durations in ms.";
	const sql = "select id, ms, :label as label from trials where result = :result order by ms limit :limit offset :offset";
	const writeKey = (id: string, file: string, source: string) => {
		mkdirSync(join(keys, id), { recursive: true });
		writeFileSync(join(keys, id, file), source);
	};
	writeKey(key, "source.sql", sql);
	writeKey(key, "meaning.md", meaning);
	writeKey("evidence", "source.sql", "select run, result, ms from trials");
	writeKey("echo", "source.agent", "harness: pi\n---\n{arc} {args.label}");
	world.harnesses.pi = world.harnesses.echo;
	writeFileSync(config, JSON.stringify({
		backings: {
			runs: { location: backing, scope: { trials: "run" } },
			attempts: { location: backing, scope: { trials: "id" } },
			agentDirectory: { location: dir },
		},
		keys: {
			[key]: { type: "sqlite", backing: "runs" },
			evidence: { type: "sqlite", backing: "attempts" },
			echo: { type: "agent", backing: "agentDirectory" },
		},
		populations: {
			runs: { backing: "runs", ids: "select distinct run as id from trials", keys: [key, "echo"] },
			attempts: { backing: "attempts", ids: "select id from trials", keys: ["evidence"] },
		},
	}));
	const synced = run("sync", config);
	assert.equal(synced.status, 0, synced.stderr);
	const { faux, models, agent, requests, reply } = fauxModels();
	const opened = await openArc({ world, storage: new MemoryStorage(), models, agent });
	t.after(() => opened.close());
	const session = (await opened.harness.snapshot(ProviderDoc, opened.root.id, context))!.sessionId;
	const arc: Client = async (request) => {
		const code = `
			let a = await tools.arc_ask(${JSON.stringify(request)});
			if (a.status === "running") a = (await tools.arc_wait({ jobs: [a.value.job] })).jobs[0];
			return JSON.stringify(a);
		`;
		faux.setResponses([reply(calls(fauxToolCall("codemode", { code }))), reply(fauxAssistantMessage("done"))]);
		await (await opened.root.submit({ type: "input", content: "inspect" }, context)).wait(context);
		const result = textOf(requests.at(-1)!.filter((m) => m.role === "toolResult").at(-1)!);
		const answer = JSON.parse(result.split("Output:\n").at(-1)!);
		assert.deepEqual(world.links.out(answer.receipt, "during"), [session]);
		if (request.key === "echo") assert.ok(answer.job);
		return { ...answer, receipt: world.receipts.get(answer.receipt)! };
	};
	const cli: Client = async ({ arc, key, args = {}, source }) => {
		const file = join(dir, "variant.sql");
		if (source !== undefined) writeFileSync(file, source);
		const r = run("ask", arc, key, JSON.stringify(args), ...(source === undefined ? [] : ["--source", file]));
		const receipt = JSON.parse(r.stderr);
		assert.equal(r.status, ["ok", "empty"].includes(receipt.status) ? 0 : 2);
		const value = !r.stdout ? null : ["source", "markdown", "echo"].includes(key) ? r.stdout.slice(0, -1) : JSON.parse(r.stdout);
		return { receipt, value, status: receipt.status };
	};
	const ui: Client = async (request) => (await post(request)).json();
	const find = (args: object) => ({ arc: "home", key: "find", args });
	const discover = async (ask: Client) => {
		const match = (await ask(find({ query: "outcomes" }))).value as { id: string }[];
		assert.equal(match?.[0]?.id, key, "new key visible by meaning");
		const runs = (await ask(find({ key: match[0].id }))).value;
		assert.deepEqual(runs, [subject]);
		return { arc: runs[0], key: match[0].id };
	};
	await assert.rejects(discover(async () => ({ value: [] }) as unknown as Answer), /new key visible/);
	const clients = [cli, ui, arc];
	const routes = [];
	for (const client of clients) routes.push(await discover(client));
	const route = routes[0];
	assert.deepEqual((await get("arc/" + key)).asKey.listedBy, [route.arc]);
	assert.deepEqual((await get("arc/" + route.arc)).keys.map((k: any) => k.key), JSON.parse(run("get", route.arc).stdout).keys);
	assert.equal((await post(route, "https://other.invalid")).status, 403);
	const parity = async (request: Request, status: string, value?: unknown) => {
		const before = world.receipts.all().length;
		const answers = [];
		for (const client of clients) answers.push(await client(request));
		const expected = answers[0];
		assert.equal(expected.status, status);
		if (value !== undefined) assert.deepEqual(expected.value, value);
		assert.equal(world.receipts.all().length, before + clients.length);
		assert.equal(new Set(answers.map((a) => a.receipt.id)).size, clients.length);
		for (const answer of answers) {
			assert.deepEqual(comparable(answer), comparable(expected));
			assert.deepEqual(world.links.out(answer.receipt.id, "about"), [request.arc]);
		}
		return expected;
	};
	const label = "it's \"quoted\" $(false)\nα";
	const args = { label, limit: 1, offset: 0, result: "fail" };
	await parity({ ...route, args }, "ok", [{ id: "try1", ms: 10, label }]);
	const next = await parity({ ...route, args: { ...args, offset: 1 } }, "ok", [{ id: "try2", ms: 22, label }]);
	const attempt = (next.value as { id: string }[])[0].id;
	await parity({ arc: attempt, key: "evidence" }, "ok", [{ run: route.arc, result: "fail", ms: 22 }]);
	await parity({ arc: route.key, key: "markdown" }, "ok", meaning);
	await parity({ arc: route.key, key: "source" }, "ok", sql);
	await parity({ ...route, args: { ...args, offset: 2 } }, "empty", []);
	await parity({ ...route, args: {} }, "error");
	await parity({ arc: attempt, key: route.key }, "unlisted", null);
	await parity({ arc: route.arc, key: "echo", args: { label } }, "ok", route.arc + " " + label);
	const source = "select count(*) as n from trials where result = 'fail'\n";
	const request = { ...route, args, source: sql + "\n-- it's safe <script>\n" };
	const markup = uiHelpers.requestCopy(request);
	assert.doesNotMatch(markup, /<script>/);
	const [shell, arcCode] = [...markup.matchAll(/<pre>([\s\S]*?)<\/pre>/g)].map((m) => decode(m[1]));
	assert.deepEqual(JSON.parse(arcCode.slice("await tools.arc_ask(".length, -1)), request);
	assert.match(shell, /ARC_DATA_DIR=/);
	const copied = spawnSync("/bin/sh", ["-c", shell], { env: { PATH: dir + ":/bin:/usr/bin" }, encoding: "utf8" });
	assert.equal(copied.status, 0, copied.stderr);
	assert.deepEqual(JSON.parse(copied.stdout), [{ id: "try1", ms: 10, label }]);
	const rendered = uiHelpers.renderAnswer(request, await ui(request));
	assert.match(rendered, /data-arc="try1"/);
	assert.match(rendered, /data-arc="receipt\./);
	const variant = await parity({ ...route, source }, "ok", [{ n: 2 }]);
	await parity({ arc: variant.receipt.variant!, key: "variantOf" }, "ok", [route.key]);
	await parity(find({ key: "evidence", offset: 1, limit: 1 }), "ok", ["try2"]);
	await parity(find({ view: "arc", id: route.arc }), "ok", await get("arc/" + route.arc));
	const report = await parity(find({ view: "sync" }), "ok");
	assert.deepEqual((report.value as any).populations, JSON.parse(synced.stdout).populations);
	assert.equal((report.value as any).selection.runs.keys[0], key);
	assert.notEqual(run("sync", join(dir, "missing.json")).status, 0);
	assert.equal(((await parity(find({ view: "sync" }), "ok")).value as any).status, "error");
});

test("a Python key reads relative files from its declared backing when launched elsewhere", (t) => {
	const f = fixture();
	t.after(() => f.close());
	const keys = join(f.dir, "keys");
	const cwd = join(f.dir, "notes");
	const config = join(f.dir, "home.json");
	const env = { ...process.env, ARC_DATA_DIR: join(f.dir, "data"), ARC_KEYS_DIR: keys };
	const cli = (...args: string[]) => spawnSync(resolve("bin/arc"), args, { cwd, env, encoding: "utf8" });
	mkdirSync(join(keys, "local"));
	writeFileSync(join(keys, "local", "source.py"), 'def read():\n    return open("marker").read()');
	writeFileSync(join(cwd, "marker"), "wrong directory");
	writeFileSync(join(f.dir, "marker"), "declared directory");
	writeFileSync(config, JSON.stringify({
		backings: { files: { location: cwd }, project: { location: f.dir } },
		keys: { local: { type: "code", backing: "project" } },
		populations: { notes: { backing: "files", ids: "*.md", keys: ["local"] } },
	}));
	assert.equal(cli("sync", config).status, 0);
	const result = cli("ask", "session-a", "local");
	assert.equal(result.stdout, "declared directory\n", result.stderr);
});
