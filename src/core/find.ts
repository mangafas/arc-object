/**
 * `find`, the built-in key on the `home` arc. Finding is an ask like any other.
 *
 *     {key}            arcs that list this key
 *     {query}          arcs whose id holds the text, then keys whose meaning
 *                      matches its words, each with its legend line
 *     {key, query}     arcs that list the key, id holding the text
 *     {about}          receipts about this arc, newest first
 *     limit            default 20
 *
 * Matching by meaning is by words for now: the query's words against each
 * key's id and meaning. No index: meanings are read where they live.
 */
import { existsSync } from "node:fs";
import { lastSync } from "./sync.ts";
import { FIND, HOME_ARC, MARKDOWN, SOURCE } from "./home.ts";
import { type Args, type Json, RUNNERS } from "./runners.ts";
import { resolveBacking, resolveLocation, type World } from "./world.ts";

/** A key's meaning: the `markdown` key run on it, without a receipt. Empty when it has none. */
export function meaning(world: World, key: string): string {
	if (!world.home.get(key)?.keys.includes(MARKDOWN)) return "";
	const decl = world.home.key(MARKDOWN);
	const source = world.sources.read(MARKDOWN);
	if (!decl?.backing || source === undefined) return "";
	const backing = world.home.backing(decl.backing);
	if (!backing) return "";
	const ctx = { backing: resolveBacking(world, backing), python: world.python, harnesses: world.harnesses, agentTimeoutMs: world.agentTimeoutMs };
	return String(RUNNERS.markdown(source, key, {}, ctx) ?? "");
}

/** The first line of a key's meaning: what the H3 legend shows. */
export function legendLine(world: World, key: string): string {
	if (Object.hasOwn(BUILTIN_LINES, key)) return BUILTIN_LINES[key];
	return meaning(world, key).split("\n").map((l) => l.trim()).find(Boolean) ?? "";
}

const STOP = new Set(["the", "and", "for", "with", "that", "this", "what", "which", "how", "are", "was", "its", "from", "has", "have", "one", "per", "any", "all", "into", "about", "does", "did", "arc", "arcs", "key", "keys"]);

export function words(text: string): string[] {
	return text
		.replace(/([a-z])([A-Z])/g, "$1 $2")
		.toLowerCase()
		.split(/[^a-z0-9]+/)
		.filter((w) => w.length >= 3 && !STOP.has(w));
}

/** Loose stem so "tokens" meets "token" and "counted" meets "count". */
function stem(w: string): string {
	return w.replace(/(ing|ed|es|s)$/, "");
}

export function find(world: World, args: Args): Json {
	const limit = args.limit === undefined ? 20 : args.limit;
	const offset = args.offset === undefined ? 0 : args.offset;
	if (typeof limit !== "number" || typeof offset !== "number" || !Number.isSafeInteger(limit + offset)
		|| !Number.isInteger(limit) || limit < 0 || offset < 0) throw new Error("limit and offset must be nonnegative integers");
	const key = typeof args.key === "string" ? args.key : undefined;
	const query = typeof args.query === "string" ? args.query : undefined;
	const about = typeof args.about === "string" ? args.about : undefined;

	if (args.view !== undefined) {
		switch (args.view) {
			case "overview": return overview(world) as Json;
			case "sync": return lastSync(world);
			case "ids": return world.home.list({ key, query, limit, offset });
			case "arc": {
				if (typeof args.id !== "string") throw new Error("arc view needs an id");
				const arc = arcView(world, args.id);
				if (!arc) throw new Error(`unknown arc: ${args.id}`);
				return arc as Json;
			}
			default: throw new Error("unknown find view");
		}
	}
	if (about !== undefined) {
		return world.receipts.db
			.prepare("select id from receipts where arc = ? order by seq desc limit ? offset ?")
			.all(about, limit, offset)
			.map((r) => r.id as string);
	}
	if (key !== undefined) return world.home.list({ key, query, limit, offset });
	if (query === undefined) throw new Error("find takes `key`, `query` or `about`");

	const out: { id: string; match: "id" | "meaning"; line?: string }[] = [];
	if (query.length) for (const id of world.home.list({ query, limit: offset + limit + 1 })) if (id !== HOME_ARC) out.push({ id, match: "id" });

	const wanted = [...new Set(words(query).map(stem))];
	if (wanted.length) {
		const scored = world.home
			.keys()
			.map((k) => {
				const text = meaning(world, k);
				if (!text) return undefined;
				const have = new Set(words(`${k} ${text}`).map(stem));
				const score = wanted.filter((w) => have.has(w)).length;
				return score ? { k, score, text } : undefined;
			})
			.filter((x) => x !== undefined)
			.sort((a, b) => b.score - a.score || (a.k < b.k ? -1 : 1));
		for (const { k, text } of scored) {
			if (out.length >= offset + limit) break;
			if (out.some((o) => o.id === k)) continue;
			out.push({ id: k, match: "meaning", line: text.split("\n").map((l) => l.trim()).find(Boolean) ?? "" });
		}
	}
	return out.slice(offset, offset + limit) as Json;
}

const BUILTIN_LINES: Record<string, string> = {
	[SOURCE]: "The code of this key, as text.",
	[FIND]: 'Find by {query}, {key}, {about: arc} for receipts or {view: "ids"} (limit 20, offset 0). Inspect {view: "overview"}, {view: "arc", id}, or {view: "sync"}.',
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

export function keyInfo(world: World, key: string) {
	const decl = world.home.key(key);
	const backing = decl?.backing && world.home.backing(decl.backing);
	const builtin = Object.hasOwn(BUILTIN_LINES, key);
	return {
		key,
		type: builtin ? "builtin" : (decl?.type ?? "unknown"),
		backing: decl?.backing ?? null,
		line: legendLine(world, key),
		unavailable: !builtin && world.sources.read(key) === undefined ? "missing source"
			: backing && !existsSync(resolveLocation(world, backing.location)) ? "missing backing" : null,
	};
}

export function overview(world: World) {
	const keys: ReturnType<typeof keyInfo>[] = [];
	const variants = [];
	for (const id of world.home.keys()) {
		const [of] = world.links.out(id, "variantOf");
		if (of) variants.push({ id, of });
		else keys.push(keyInfo(world, id));
	}
	const backings = world.home.db.prepare("select arc from backings order by arc").all()
		.map((row) => row.arc as string)
		.map((id) => {
			const b = world.home.backing(id)!;
			return { id, location: b.location, resolved: resolveLocation(world, b.location), scope: b.scope ?? null, keys: keys.filter(k => k.backing === id).map(k => k.key) };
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
		keys: keys.map(k => ({ ...k, listedBy: count(k.key) })),
		variants,
		backings,
		conversations: world.home.list({ key: "asked" }).map((id) => ({ id, asks: world.links.in(id, "during").length })),
		receipts,
	};
}

export function arcView(world: World, id: string) {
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
		receipt: arc.keys.includes("receipt") ? (world.receipts.get(id) ?? null) : null,
		asksAbout: world.receipts.db.prepare("select count(*) as n from receipts where arc = ?").get(id)!.n,
	};
}
