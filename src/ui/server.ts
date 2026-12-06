/**
 * A local page over the home, so a person can see what's going on. Asks made
 * here go through the same `ask` as the agent's and leave receipts like any
 * other: the UI is one more door, not a side channel.
 *
 *   GET  /                 the page
 *   GET  /api/overview     counts, keys, backings, conversations, recent asks
 *   GET  /api/arc/:id      one arc: what it is, its keys, its links
 *   POST /api/ask          {arc, key, args?, source?} → answer
 */
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ask, askAsync, isBackground } from "../core/ask.ts";
import { legendLine } from "../core/find.ts";
import { FIND, HOME_ARC, SOURCE } from "../core/home.ts";
import type { Args } from "../core/runners.ts";
import { resolveLocation, type World } from "../core/world.ts";

const PAGE = join(dirname(fileURLToPath(import.meta.url)), "index.html");

const BUILTIN_LINES: Record<string, string> = {
	[SOURCE]: "The code of this key, as text.",
	[FIND]: "Find arcs: {key}, {query}, or {about: arc}.",
};

/** What kind of thing an arc is, read off what it lists and declares. Only for showing. */
export function kindOf(world: World, id: string): string {
	if (id === HOME_ARC) return "home";
	const arc = world.home.get(id);
	if (!arc) return "unknown";
	if (world.home.key(id)) return world.links.out(id, "variantOf").length ? "variant" : "key";
	if (world.home.backing(id)) return "backing";
	if (arc.keys.includes("receipt")) return "receipt";
	if (arc.keys.includes("asked")) return "conversation";
	if (arc.keys.includes("events")) return "session";
	if (arc.keys.includes("note")) return "note";
	return arc.keys.length ? "arc" : "bare arc";
}

function keyInfo(world: World, key: string) {
	const decl = world.home.key(key);
	return {
		key,
		type: key in BUILTIN_LINES ? "builtin" : (decl?.type ?? "unknown"),
		backing: decl?.backing ?? null,
		line: BUILTIN_LINES[key] ?? legendLine(world, key),
	};
}

function overview(world: World) {
	const keys = world.home.keys().filter((k) => !world.links.out(k, "variantOf").length);
	const variants = world.home.keys().filter((k) => world.links.out(k, "variantOf").length);
	const backings = world.home
		.list()
		.filter((id) => world.home.backing(id))
		.map((id) => {
			const b = world.home.backing(id)!;
			return { id, location: b.location, resolved: resolveLocation(world, b.location), scope: b.scope ?? null, keys: keys.filter((k) => world.home.key(k)?.backing === id) };
		});
	const receipts = world.receipts.db.prepare("select id, arc, key, type, status, variant, ms, at from receipts order by seq desc limit 40").all();
	const count = (key: string) => (world.home.db.prepare("select count(*) as n from listings where key = ?").get(key)!.n as number);
	return {
		counts: {
			arcs: world.home.count(),
			sessions: count("events"),
			notes: count("note"),
			conversations: count("asked"),
			receipts: count("receipt"),
			keys: keys.length,
			variants: variants.length,
			backings: backings.length,
		},
		keys: keys.map((k) => ({ ...keyInfo(world, k), listedBy: count(k) })),
		variants: variants.map((v) => ({ id: v, of: world.links.out(v, "variantOf")[0] })),
		backings,
		conversations: world.home.list({ key: "asked" }).map((id) => ({ id, asks: world.links.in(id, "during").length })),
		receipts,
	};
}

function arcView(world: World, id: string) {
	const arc = world.home.get(id);
	if (!arc) return undefined;
	const decl = world.home.key(id);
	const backing = world.home.backing(id);
	return {
		id,
		kind: kindOf(world, id),
		keys: arc.keys.map((k) => keyInfo(world, k)),
		asKey: decl ? { ...decl, listedBy: world.home.list({ key: id, limit: 12 }), listedCount: (world.home.db.prepare("select count(*) as n from listings where key = ?").get(id)!.n as number) } : null,
		asBacking: backing ? { ...backing, resolved: resolveLocation(world, backing.location) } : null,
		links: world.links.around(id),
		receipt: id.startsWith("receipt.") ? (world.receipts.get(id) ?? null) : null,
		asksAbout: world.receipts.db.prepare("select count(*) as n from receipts where arc = ?").get(id)!.n,
	};
}

async function body(req: IncomingMessage): Promise<unknown> {
	let text = "";
	for await (const chunk of req) text += chunk;
	return text ? JSON.parse(text) : {};
}

function send(res: ServerResponse, status: number, data: unknown, type = "application/json"): void {
	res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
	res.end(type === "application/json" ? JSON.stringify(data) : (data as string));
}

export function startUi(world: World, port = 4747): Promise<string> {
	const server = createServer(async (req, res) => {
		try {
			const url = new URL(req.url ?? "/", "http://localhost");
			if (req.method === "GET" && url.pathname === "/") return send(res, 200, readFileSync(PAGE, "utf-8"), "text/html; charset=utf-8");
			if (req.method === "GET" && url.pathname === "/api/overview") return send(res, 200, overview(world));
			if (req.method === "GET" && url.pathname.startsWith("/api/arc/")) {
				const view = arcView(world, decodeURIComponent(url.pathname.slice("/api/arc/".length)));
				return view ? send(res, 200, view) : send(res, 404, { error: "unknown arc" });
			}
			if (req.method === "POST" && url.pathname === "/api/ask") {
				const { arc, key, args, source } = (await body(req)) as { arc: string; key: string; args?: Args; source?: string };
				const options = source ? { source } : {};
				const answer = isBackground(world, arc, key) ? await askAsync(world, arc, key, args ?? {}, options) : ask(world, arc, key, args ?? {}, options);
				return send(res, 200, answer);
			}
			send(res, 404, { error: "not found" });
		} catch (error) {
			send(res, 500, { error: error instanceof Error ? error.message : String(error) });
		}
	});
	return new Promise((done) => server.listen(port, "127.0.0.1", () => done(`http://127.0.0.1:${port}/`)));
}
