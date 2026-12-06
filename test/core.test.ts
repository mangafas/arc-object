import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { ask, askAsync, isBackground, variantId } from "../src/core/ask.ts";
import { legendLine } from "../src/core/find.ts";
import { HOME_ARC } from "../src/core/home.ts";
import { sync } from "../src/core/sync.ts";
import { closeWorld, openWorld } from "../src/core/world.ts";
import { join } from "node:path";
import { A, B, type Fixture, fixture } from "./fixture.ts";

let f: Fixture;
beforeEach(() => {
	f = fixture();
});
afterEach(() => f.close());

describe("the home", () => {
	test("an arc is an id; one with no keys is still an arc", () => {
		f.world.home.create("bare");
		assert.deepEqual(f.world.home.get("bare"), { id: "bare", keys: [] });
	});

	test("only declared keys can be listed", () => {
		f.world.home.create("bare");
		assert.throws(() => f.world.home.setKeys("bare", ["undeclared"]), /not a key/);
		f.world.home.create("plain");
		assert.throws(() => f.world.home.setKeys("bare", ["plain"]), /not a key/);
	});

	test("only a key lists `source`", () => {
		f.world.home.create("bare");
		assert.throws(() => f.world.home.setKeys("bare", ["source"]), /only a key/);
	});

	test("a key and a backing are arcs, and a key lists source and markdown", () => {
		assert.deepEqual(f.world.home.get("events"), { id: "events", keys: ["source", "markdown"] });
		assert.deepEqual(f.world.home.key("events"), { type: "sqlite", backing: "traces" });
		assert.ok(f.world.home.get("traces"));
		assert.ok(f.world.home.backing("traces")?.scope);
	});

	test("reopening the world keeps what a key arc lists beyond source and markdown", () => {
		f.world.home.setKeys("events", ["source", "markdown", "provider"]);
		const again = openWorld({ dataDir: join(f.dir, "data"), keysDir: join(f.dir, "keys"), root: f.dir });
		try {
			assert.deepEqual(again.home.get("events")!.keys, ["source", "markdown", "provider"]);
		} finally {
			closeWorld(again);
		}
	});

	test("sync copies ids only, adds without removing, and is repeatable", () => {
		assert.ok(f.world.home.get(A));
		assert.equal(f.world.home.get("session-unlisted"), undefined);
		const before = f.world.home.count();
		const report = sync(f.world, f.file);
		assert.equal(report.populations.sessions.created, 0);
		assert.equal(f.world.home.count(), before);
		assert.deepEqual(f.world.home.get(A)!.keys, ["events", "provider", "textOf", "spread", "children", "parents", "ask", "nothing", "note"]);
	});
});

describe("ask: authority runs one way", () => {
	test("an unknown arc is refused, even with data under its id", () => {
		const r = ask(f.world, "session-unlisted", "events");
		assert.equal(r.status, "unknown-arc");
		assert.equal(r.value, null);
	});

	test("an unlisted key is refused", () => {
		f.world.home.create("bare");
		assert.equal(ask(f.world, "bare", "events").status, "unlisted");
	});

	test("a listed key with nothing behind it is empty", () => {
		assert.equal(ask(f.world, B, "note").status, "unlisted");
		f.world.home.setKeys(B, [...f.world.home.get(B)!.keys, "note"]);
		const r = ask(f.world, B, "note");
		assert.equal(r.status, "empty");
		assert.equal(r.value, "");
		assert.equal(ask(f.world, A, "nothing").status, "empty");
	});
});

describe("the runners", () => {
	test("sqlite answers for this arc only, with no `:arc` in the query", () => {
		assert.deepEqual(ask(f.world, A, "events").value, [
			{ kind: "message", count: 2 },
			{ kind: "tool_call", count: 1 },
		]);
		assert.deepEqual(ask(f.world, B, "events").value, [{ kind: "message", count: 1 }]);
		assert.deepEqual(ask(f.world, A, "provider").value, [{ provider: "codex" }]);
	});

	test("sqlite binds args by name", () => {
		assert.deepEqual(ask(f.world, A, "textOf", { kind: "message" }).value, [{ text: "hello" }, { text: "there" }]);
		const r = ask(f.world, A, "textOf");
		assert.equal(r.status, "error");
		assert.match(r.receipt.error!, /needs arg `kind`/);
	});

	test("markdown reads a file under its backing", () => {
		assert.equal(ask(f.world, A, "note").value, "# session a\nwe compared things");
		assert.equal(ask(f.world, "events", "markdown").value, "Events counted by kind.\nMore detail here.");
	});

	test("code calls the function with args by name", () => {
		assert.deepEqual(ask(f.world, A, "spread", { values: [1, 2, 3] }).value, { n: 3, sum: 6 });
	});

	test("graph reads links from either end", () => {
		f.world.links.link(A, "child", B);
		assert.deepEqual(ask(f.world, A, "children").value, [B]);
		assert.deepEqual(ask(f.world, B, "parents").value, [A]);
		assert.equal(ask(f.world, B, "children").status, "empty");
		assert.throws(() => f.world.links.link(A, "child", "nowhere"), /unknown arc/);
	});

	test("an agent key has to be awaited, and runs read-only in its backing", async () => {
		assert.equal(isBackground(f.world, A, "ask"), true);
		assert.equal(isBackground(f.world, A, "events"), false);
		const sync = ask(f.world, A, "ask", { question: "why?" });
		assert.equal(sync.status, "error");
		assert.match(sync.receipt.error!, /askAsync/);
		const r = await askAsync(f.world, A, "ask", { question: "why?" });
		assert.equal(r.value, `about ${A}: why?`);
		assert.equal(r.receipt.type, "agent");
	});
});

describe("built-in keys", () => {
	test("`source` gives a key's code and is not an arc", () => {
		assert.equal(ask(f.world, "events", "source").value, "select kind, count(*) as count from events group by 1 order by 1");
		assert.equal(ask(f.world, "source", "source").status, "unknown-arc");
		assert.equal(ask(f.world, "events", "source").receipt.type, "builtin");
	});

	test("find by key, by id, and by meaning", () => {
		assert.deepEqual(ask(f.world, HOME_ARC, "find", { key: "note" }).value, [A]);
		const byId = ask(f.world, HOME_ARC, "find", { query: "session-b" }).value as { id: string; match: string }[];
		assert.deepEqual(byId[0], { id: B, match: "id" });
		assert.ok(byId.slice(1).every((m) => m.match === "meaning"));
		const byMeaning = ask(f.world, HOME_ARC, "find", { query: "which harness made it" }).value as { id: string; match: string; line: string }[];
		assert.equal(byMeaning[0].id, "provider");
		assert.equal(byMeaning[0].match, "meaning");
		assert.equal(byMeaning[0].line, "The harness that produced a session.");
	});

	test("the legend line is the first line of a key's meaning", () => {
		assert.equal(legendLine(f.world, "events"), "Events counted by kind.");
		assert.equal(legendLine(f.world, A), "");
	});
});

describe("variants are proxy arcs", () => {
	const count = "select count(*) as n from events";

	test("a variant runs on this arc, becomes an arc, and links to its key", () => {
		const r = ask(f.world, A, "events", {}, { source: count });
		assert.deepEqual(r.value, [{ n: 3 }]);
		const id = variantId("events", count);
		assert.equal(r.receipt.variant, id);
		assert.deepEqual(f.world.home.get(id), { id, keys: ["source", "variantOf"] });
		assert.deepEqual(f.world.home.key(id), { type: "sqlite", backing: "traces" });
		assert.equal(ask(f.world, id, "source").value, count);
		assert.deepEqual(ask(f.world, id, "variantOf").value, ["events"]);
	});

	test("the same source is the same variant", () => {
		ask(f.world, A, "events", {}, { source: count });
		ask(f.world, B, "events", {}, { source: count });
		assert.deepEqual(ask(f.world, B, "events", {}, { source: count }).value, [{ n: 1 }]);
		assert.equal(f.world.home.list({ query: "events.v" }).length, 1);
	});

	test("no variant can leave its arc", () => {
		for (const source of ["select count(*) as n from src.events", "select count(*) as n from main.events where session_id != 'session-a'", "select * from secrets"]) {
			const r = ask(f.world, A, "events", {}, { source });
			if (r.status === "error") continue;
			assert.deepEqual(r.value, source.includes("main.events") ? [{ n: 0 }] : [], source);
		}
		const all = ask(f.world, A, "events", {}, { source: "select count(distinct session_id) as n from events" });
		assert.deepEqual(all.value, [{ n: 1 }]);
	});

	test("an unlisted key can't be reached through a variant", () => {
		f.world.home.create("bare");
		assert.equal(ask(f.world, "bare", "events", {}, { source: count }).status, "unlisted");
	});

	test("built-in keys have no variants", () => {
		assert.equal(ask(f.world, "events", "source", {}, { source: "x" }).status, "error");
	});

	test("the key's own source is not a variant", () => {
		const own = ask(f.world, "events", "source").value as string;
		assert.equal(ask(f.world, A, "events", {}, { source: own }).receipt.variant, undefined);
	});
});

describe("receipts are arcs", () => {
	test("every ask leaves one, linked about the arc asked, readable through `receipt`", () => {
		const r = ask(f.world, A, "provider");
		assert.deepEqual(f.world.home.get(r.receipt.id), { id: r.receipt.id, keys: ["receipt", "about"] });
		assert.deepEqual(ask(f.world, r.receipt.id, "about").value, [A]);
		const row = ask(f.world, r.receipt.id, "receipt").value as Record<string, unknown>[];
		assert.equal(row.length, 1);
		assert.equal(row[0].key, "provider");
		assert.equal(row[0].status, "ok");
	});

	test("refused asks leave receipts too", () => {
		const r = ask(f.world, "nowhere", "events");
		assert.equal(f.world.receipts.get(r.receipt.id)?.status, "unknown-arc");
		assert.ok(f.world.home.get(r.receipt.id));
	});

	test("find {about} gives receipts about an arc, newest first", () => {
		const first = ask(f.world, A, "provider").receipt.id;
		const second = ask(f.world, A, "events").receipt.id;
		ask(f.world, B, "events");
		assert.deepEqual(ask(f.world, HOME_ARC, "find", { about: A }).value, [second, first]);
	});

	test("one receipt per ask id, even when the ask is replayed", () => {
		const a = ask(f.world, A, "events", {}, { askId: "conv-1:call-1" });
		const b = ask(f.world, A, "events", {}, { askId: "conv-1:call-1" });
		assert.equal(a.receipt.id, b.receipt.id);
		assert.equal(f.world.receipts.all().filter((r) => r.askId === "conv-1:call-1").length, 1);
	});

	test("a receipt holds fingerprints of source, input and output", () => {
		const r = ask(f.world, A, "events").receipt;
		for (const fp of [r.source, r.input, r.output]) assert.match(fp!, /^sha256:[0-9a-f]{64}$/);
		assert.ok(r.bytes > 0);
		assert.equal(r.type, "sqlite");
	});
});
