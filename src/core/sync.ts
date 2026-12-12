/**
 * Load declarations into the home and make one arc per id a population names.
 * Only ids are copied out of a backing; never anything else.
 *
 * A population says where its ids come from and which keys its arcs list:
 *
 *     sqlite backing    `ids` is a query returning an `id` column
 *     folder backing    `ids` is `*.<ext>`: each file's name without the extension
 *
 * Sync adds; it never removes an arc or a key an arc already lists.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import type { Json } from "./runners.ts";
import { isId } from "./home.ts";
import { type Declarations, declare, resolveLocation, type World } from "./world.ts";

export interface Population {
	backing: string;
	ids: string;
	keys: string[];
}

export interface HomeFile extends Declarations {
	populations?: Record<string, Population>;
}

export interface SyncReport {
	/** Per population: ids found, arcs created, ids skipped as not valid arc ids. */
	populations: Record<string, { found: number; created: number; skipped: number }>;
	arcs: number;
}

export function readHomeFile(path: string): HomeFile {
	return JSON.parse(readFileSync(path, "utf-8")) as HomeFile;
}

function enumerate(world: World, population: Population): string[] {
	const backing = world.home.backing(population.backing);
	if (!backing) throw new Error(`not a backing: ${population.backing}`);
	const location = resolveLocation(world, backing.location);
	if (!existsSync(location)) return [];
	if (backing.scope) {
		const db = new DatabaseSync(location, { readOnly: true });
		try {
			return db.prepare(population.ids).all().map((r) => String(r.id));
		} finally {
			db.close();
		}
	}
	const m = /^\*(\.[A-Za-z0-9]+)$/.exec(population.ids);
	if (!m) throw new Error(`a folder population's ids look like \`*.md\`: ${population.ids}`);
	return readdirSync(location)
		.filter((f) => f.endsWith(m[1]))
		.map((f) => f.slice(0, -m[1].length))
		.sort();
}

function apply(world: World, file: HomeFile): SyncReport {
	declare(world, file);
	const report: SyncReport = { populations: {}, arcs: 0 };
	for (const [name, population] of Object.entries(file.populations ?? {})) {
		const ids = enumerate(world, population);
		let created = 0;
		let skipped = 0;
		for (const id of ids) {
			if (!isId(id)) {
				skipped++;
				continue;
			}
			if (world.home.ensure(id)) created++;
			const have = world.home.get(id)!.keys;
			const add = population.keys.filter((k) => !have.includes(k));
			if (add.length) world.home.setKeys(id, [...have, ...add]);
		}
		report.populations[name] = { found: ids.length, created, skipped };
	}
	report.arcs = world.home.count();
	return report;
}

/** The last operator sync, including its selection and any failure. No represented rows. */
export function lastSync(world: World): Json {
	const row = world.receipts.db.prepare("select report from last_sync where id = 1").get();
	return row ? JSON.parse(row.report as string) : null;
}

export function sync(world: World, input: HomeFile | string): SyncReport {
	let file: HomeFile | undefined;
	const path = typeof input === "string" ? input : null;
	const record = (result: object) => {
		const report = JSON.stringify({ path, at: new Date().toISOString(), selection: file?.populations, ...result });
		world.receipts.db.prepare("insert or replace into last_sync values (1, ?)").run(report);
	};
	let report: SyncReport;
	try {
		const declarations = typeof input === "string" ? readHomeFile(input) : input;
		file = declarations;
		report = world.home.transaction(() => apply(world, declarations));
	} catch (error) {
		record({ status: "error", error: error instanceof Error ? error.message : String(error) });
		throw error;
	}
	record({ status: "ok", ...report });
	return report;
}
