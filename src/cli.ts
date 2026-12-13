/**
 * arc sync [home.json]                  load declarations, make arcs from populations
 * arc get <arc>                         the arc: its id and the keys it lists
 * arc ui [port]                        a local page over the home, default port 4747
 * arc ask <arc> <key> [args-json] [--source <file>]
 *                                       the representation, then the receipt on stderr
 *
 * A layer above core (eval-desk) wraps `main` with its own world and page.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { askAsync } from "./core/ask.ts";
import type { Args } from "./core/runners.ts";
import { sync } from "./core/sync.ts";
import { closeWorld, openWorld, REPO_ROOT, type World } from "./core/world.ts";
import { startUi, type UiPlugin } from "./ui/server.ts";

const USAGE = "usage: arc sync [home.json] | arc ui [port] | arc get <arc> | arc ask <arc> <key> [args-json] [--source <file|->]\nDiscover keys with bin/arc ask home find '{\"view\":\"overview\"}'";

export interface CliOptions {
	/** Default `openWorld()`. */
	open?: () => World;
	/** Default: sync `<repo>/home.json`. */
	sync?: (world: World, file?: string) => object;
	ui?: UiPlugin;
}

export async function main(argv: string[], options: CliOptions = {}): Promise<number> {
	const [command, ...rest] = argv;
	const world = (options.open ?? openWorld)();
	if (command === "ui") {
		const url = await startUi(world, rest[0] ? Number(rest[0]) : undefined, options.ui);
		console.log(`arc ui: ${url}  (ctrl-c to stop)`);
		return new Promise<number>(() => {});
	}
	try {
		switch (command) {
			case "sync": {
				const report = options.sync ? options.sync(world, rest[0]) : sync(world, rest[0] ?? join(REPO_ROOT, "home.json"));
				console.log(JSON.stringify(report, null, 2));
				return 0;
			}
			case "get": {
				const arc = rest[0] && world.home.get(rest[0]);
				if (!arc) {
					console.error(rest[0] ? `unknown arc: ${rest[0]}` : USAGE);
					return 1;
				}
				console.log(JSON.stringify(arc));
				return 0;
			}
			case "ask": {
				const at = rest.indexOf("--source");
				const source = at >= 0 ? readFileSync(rest[at + 1] === "-" ? 0 : rest[at + 1], "utf-8") : undefined;
				const [arc, key, json] = at >= 0 ? rest.filter((_, i) => i !== at && i !== at + 1) : rest;
				if (!arc || !key) {
					console.error(USAGE);
					return 1;
				}
				const args = (json ? JSON.parse(json) : {}) as Args;
				const answer = await askAsync(world, arc, key, args, { source });
				if (answer.value !== null) console.log(typeof answer.value === "string" ? answer.value : JSON.stringify(answer.value, null, 2));
				console.error(JSON.stringify(answer.receipt));
				return answer.status === "ok" || answer.status === "empty" ? 0 : 2;
			}
			default:
				console.error(USAGE);
				return 1;
		}
	} finally {
		closeWorld(world);
	}
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2));
