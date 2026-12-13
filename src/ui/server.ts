/**
 * A local page over the home, so a person can see what's going on. Asks made
 * here go through the same `ask` as the agent's and leave receipts like any
 * other: the UI is one more door, not a side channel.
 *
 *   GET  /                 the page
 *   GET  /api/overview     counts, keys, backings, conversations, recent asks
 *   GET  /api/arc/:id      one arc: what it is, its keys, its links
 *   POST /api/ask          {arc, key, args?, source?} → answer
 *
 * A layer above core adds its own page through a `UiPlugin`: files served from
 * its folder, script and style tags added to the page, and POST routes.
 */
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { askAsync } from "../core/ask.ts";
import { arcView, overview } from "../core/find.ts";
import { isId } from "../core/home.ts";
import type { Args, Json } from "../core/runners.ts";
import { REPO_ROOT, type World } from "../core/world.ts";

const UI = dirname(fileURLToPath(import.meta.url));
const TYPES: Record<string, string> = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html" };

export interface UiPlugin {
	/** The folder its files are served from, at `/<file>`. */
	dir: string;
	scripts?: string[];
	styles?: string[];
	/** POST routes, same-origin JSON only, like /api/ask. */
	post?: Record<string, (world: World, input: Record<string, unknown>) => Promise<unknown>>;
	/** The command the page's copyable CLI lines use. Default `bin/arc`. */
	command?: string;
	/** Env vars the copyable CLI lines carry, beyond ARC_DATA_DIR. */
	env?: Record<string, string | undefined>;
}

function page(plugin?: UiPlugin): string {
	const html = readFileSync(join(UI, "index.html"), "utf-8");
	const tags = (names: string[] | undefined, tag: (n: string) => string) => (names ?? []).map(tag).join("\n");
	return html
		.replace("<!-- plugin styles -->", tags(plugin?.styles, (n) => `<link rel="stylesheet" href="/${n}">`))
		.replace("<!-- plugin scripts -->", tags(plugin?.scripts, (n) => `<script src="/${n}"></script>`));
}

function asset(plugin: UiPlugin | undefined, path: string): [string, string] | undefined {
	const name = path.slice(1);
	if (!plugin || ![...(plugin.scripts ?? []), ...(plugin.styles ?? [])].includes(name)) return;
	return [readFileSync(join(plugin.dir, name), "utf-8"), TYPES[extname(name)] ?? "text/plain"];
}

/** Link exact arc ids in structured answers without guessing which fields carry ids. */
function references(world: World, value: Json): string[] {
	const ids = new Set<string>();
	function visit(v: Json) {
		if (typeof v === "string" && isId(v) && world.home.has(v)) ids.add(v);
		else if (v && typeof v === "object") Object.values(v).forEach(visit);
	}
	visit(value);
	return [...ids];
}

async function body(req: IncomingMessage): Promise<unknown> {
	req.setEncoding("utf8");
	let text = "";
	for await (const chunk of req) text += chunk;
	return text ? JSON.parse(text) : {};
}

function send(res: ServerResponse, status: number, data: unknown, type = "application/json"): void {
	res.writeHead(status, { "content-type": type, "cache-control": "no-store", "x-frame-options": "DENY", "x-content-type-options": "nosniff" });
	res.end(type === "application/json" ? JSON.stringify(data) : (data as string));
}

export function startUi(world: World, port = 4747, plugin?: UiPlugin): Promise<string> {
	const server = createServer(async (req, res) => {
		try {
			const host = `127.0.0.1:${req.socket.localPort}`;
			if (req.headers.host !== host) return send(res, 403, { error: "use the local UI address" });
			const url = new URL(req.url ?? "/", "http://" + host);
			if (req.method === "GET" && url.pathname === "/") return send(res, 200, page(plugin), "text/html; charset=utf-8");
			const file = req.method === "GET" ? asset(plugin, url.pathname) : undefined;
			if (file) return send(res, 200, file[0], file[1] + "; charset=utf-8");
			if (req.method === "GET" && url.pathname === "/api/overview") return send(res, 200, {
				...overview(world),
				cli: {
					ARC_DATA_DIR: world.dataDir === join(REPO_ROOT, "data") ? undefined : world.dataDir,
					ARC_KEYS_DIR: plugin ? undefined : world.keysDir === join(REPO_ROOT, "keys") ? undefined : world.keysDir,
					...plugin?.env,
				},
				command: plugin?.command ?? "bin/arc",
			});
			if (req.method === "GET" && url.pathname.startsWith("/api/arc/")) {
				const view = arcView(world, decodeURIComponent(url.pathname.slice("/api/arc/".length)));
				return view ? send(res, 200, view) : send(res, 404, { error: "unknown arc" });
			}
			const route = plugin?.post?.[url.pathname];
			if (req.method === "POST" && (url.pathname === "/api/ask" || route)) {
				if (req.headers.origin !== "http://" + host || req.headers["content-type"]?.split(";")[0] !== "application/json") {
					return send(res, 403, { error: "expected a same-origin JSON request" });
				}
				if (route) {
					try {
						const input = await body(req) as Record<string,unknown>;
						return send(res, 200, await route(world, input));
					} catch (error) {
						return send(res, 400, { error: error instanceof Error ? error.message : String(error) });
					}
				}
				const { arc, key, args, source } = (await body(req)) as { arc: string; key: string; args?: Args; source?: string };
				if (typeof arc !== "string" || typeof key !== "string" || (source !== undefined && typeof source !== "string")) {
					return send(res, 400, { error: "expected arc, key and optional source strings" });
				}
				const answer = await askAsync(world, arc, key, args, { source });
				return send(res, 200, { ...answer, references: references(world, answer.value) });
			}
			send(res, 404, { error: "not found" });
		} catch (error) {
			send(res, 500, { error: error instanceof Error ? error.message : String(error) });
		}
	});
	return new Promise((done, fail) => {
		server.once("error", fail);
		server.listen(port, "127.0.0.1", () => {
			const address = server.address();
			if (address && typeof address === "object") done(`http://127.0.0.1:${address.port}/`);
		});
	});
}
