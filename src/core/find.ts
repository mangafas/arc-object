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
import { HOME_ARC, MARKDOWN } from "./home.ts";
import { type Args, type Json, RUNNERS } from "./runners.ts";
import { resolveBacking, type World } from "./world.ts";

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
	const limit = typeof args.limit === "number" ? args.limit : 20;
	const key = typeof args.key === "string" ? args.key : undefined;
	const query = typeof args.query === "string" ? args.query : undefined;
	const about = typeof args.about === "string" ? args.about : undefined;

	if (about !== undefined) {
		return world.receipts.db
			.prepare("select id from receipts where arc = ? order by seq desc limit ?")
			.all(about, limit)
			.map((r) => r.id as string);
	}
	if (key !== undefined) return world.home.list({ key, query, limit });
	if (query === undefined) throw new Error("find takes `key`, `query` or `about`");

	const out: { id: string; match: "id" | "meaning"; line?: string }[] = [];
	if (query.length) for (const id of world.home.list({ query, limit })) if (id !== HOME_ARC) out.push({ id, match: "id" });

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
			if (out.length >= limit) break;
			if (out.some((o) => o.id === k)) continue;
			out.push({ id: k, match: "meaning", line: text.split("\n").map((l) => l.trim()).find(Boolean) ?? "" });
		}
	}
	return out.slice(0, limit) as Json;
}
