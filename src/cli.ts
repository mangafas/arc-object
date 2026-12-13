/**
 * arc sync [home.json]                  load declarations, make arcs from populations
 * arc get <arc>                         the arc: its id and the keys it lists
 * arc run <evaluation> <id...> [--max-sessions N] [--max-input-tokens N] [--max-cost-usd N]
 * arc ui [port]                        a local page over the home, default port 4747
 * arc ask <arc> <key> [args-json] [--source <file>]
 *                                       the representation, then the receipt on stderr
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { askAsync } from "./core/ask.ts";
import type { Args } from "./core/runners.ts";
import { sync } from "./core/sync.ts";
import { closeWorld, openWorld, REPO_ROOT } from "./core/world.ts";
import { migrateJudgements } from "./evaluation/judgement.ts";
import { runLocal } from "./harness/local.ts";
import { startUi } from "./ui/server.ts";

const USAGE = "usage: arc sync [home.json] | arc run <evaluation> <id...> | arc ui [port] | arc get <arc> | arc ask <arc> <key> [args-json] [--source <file|->]\nDiscover keys with bin/arc ask home find '{\"view\":\"overview\"}'";

async function main(argv: string[]): Promise<number> {
	const [command, ...rest] = argv;
	const world = openWorld();
	if (command === "ui") {
		const url = await startUi(world, rest[0] ? Number(rest[0]) : undefined);
		console.log(`arc ui: ${url}  (ctrl-c to stop)`);
		return new Promise<number>(() => {});
	}
	try {
		switch (command) {
			case "run": {
				try {
					if (rest.length !== 1 || !rest[0].startsWith("{")) {
						const { runArgs } = await import("./evaluation/offline.ts");
						console.log(JSON.stringify(await runArgs(world, rest), null, 2));
						return 0;
					}
					console.log(JSON.stringify(await runLocal(world, JSON.parse(rest[0])), null, 2));
					return 0;
				} catch (error) {
					console.error(error instanceof Error ? error.message : String(error));
					return 2;
				}
			}
			case "sync": {
				const report = sync(world, rest[0] ?? join(REPO_ROOT, "home.json"));
				migrateJudgements(world);
				report.arcs = world.home.count();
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

process.exitCode = await main(process.argv.slice(2));
