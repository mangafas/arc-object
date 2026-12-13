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
import { runLocal } from "../harness/local.ts";
import { askAsync } from "../core/ask.ts";
import { arcView, overview } from "../core/find.ts";
import { isId } from "../core/home.ts";
import type { Args, Json } from "../core/runners.ts";
import { REPO_ROOT, type World } from "../core/world.ts";

const UI = dirname(fileURLToPath(import.meta.url));
const assets = new Map([
	["/", ["index.html", "text/html"]],
	["/views.js", ["views.js", "text/javascript"]],
	["/workspace.js", ["workspace.js", "text/javascript"]],
	["/desk.js", ["desk.js", "text/javascript"]],
	["/desk.css", ["desk.css", "text/css"]],
]);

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

export function startUi(world: World, port = 4747): Promise<string> {
	const server = createServer(async (req, res) => {
		try {
			const host = `127.0.0.1:${req.socket.localPort}`;
			if (req.headers.host !== host) return send(res, 403, { error: "use the local UI address" });
			const url = new URL(req.url ?? "/", "http://" + host);
			const asset = assets.get(url.pathname);
			if (req.method === "GET" && asset) return send(res, 200, readFileSync(join(UI, asset[0]), "utf-8"), asset[1] + "; charset=utf-8");
			if (req.method === "GET" && url.pathname === "/api/overview") return send(res, 200, {
				...overview(world),
				cli: {
					ARC_DATA_DIR: world.dataDir === join(REPO_ROOT, "data") ? undefined : world.dataDir,
					ARC_KEYS_DIR: world.keysDir === join(REPO_ROOT, "keys") ? undefined : world.keysDir,
				},
			});
			if (req.method === "GET" && url.pathname.startsWith("/api/arc/")) {
				const view = arcView(world, decodeURIComponent(url.pathname.slice("/api/arc/".length)));
				return view ? send(res, 200, view) : send(res, 404, { error: "unknown arc" });
			}
			if (req.method === "POST" && (url.pathname === "/api/ask" || url.pathname === "/api/run")) {
				if (req.headers.origin !== "http://" + host || req.headers["content-type"]?.split(";")[0] !== "application/json") {
					return send(res, 403, { error: "expected a same-origin JSON request" });
				}
				if (url.pathname === "/api/run") {
					try {
						const input = await body(req) as Record<string,unknown>;
						return send(res, 200, await runLocal(world, input));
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
