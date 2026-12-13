/**
 * A world: the home, the stores core writes (links, receipts, variant
 * sources), and how to run things. `openWorld` also declares the core arcs:
 * the `home` arc, the backings core owns, and the keys core itself relies on.
 */
import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { type BackingDecl, FIND, Home, HOME_ARC, type KeyDecl, MARKDOWN, SOURCE } from "./home.ts";
import { Links } from "./links.ts";
import { Receipts } from "./receipts.ts";
import { type Harness, HARNESSES } from "./runners.ts";
import { KeySources } from "./sources.ts";

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export interface World {
	/** Reviewed answering drafts can restrict asks to declared sources. */
	variants?: boolean;
	home: Home;
	dataDir: string;
	keysDir: string;
	links: Links;
	receipts: Receipts;
	sources: KeySources;
	/** What relative backing locations resolve against. */
	root: string;
	python: string;
	harnesses: Record<string, Harness>;
	agentTimeoutMs: number;
}

export interface WorldOptions {
	/** Where the home, links, receipts and variants live. Default `<root>/data`. */
	dataDir?: string;
	/** The shipped keys. Default `<repo>/keys`. */
	keysDir?: string;
	/** What relative backing locations resolve against. Default the repo. */
	root?: string;
	python?: string;
	harnesses?: Record<string, Harness>;
	agentTimeoutMs?: number;
}

export interface Declarations {
	backings?: Record<string, BackingDecl>;
	keys?: Record<string, KeyDecl>;
}

/** Expand `~` and resolve against the world's root. */
export function resolveLocation(world: Pick<World, "root">, location: string): string {
	if (location === "~" || location.startsWith("~/")) return join(homedir(), location.slice(1));
	return isAbsolute(location) ? location : join(world.root, location);
}

export function resolveBacking(world: Pick<World, "root">, backing: BackingDecl): BackingDecl {
	return { ...backing, location: resolveLocation(world, backing.location) };
}

/** Make each declared backing and key an arc and declare it. A key lists `source` and `markdown`; whatever else it lists stays. */
export function declare(world: World, decls: Declarations): void {
	const { home } = world;
	home.transaction(() => {
		for (const [id, decl] of Object.entries(decls.backings ?? {})) {
			home.ensure(id);
			home.declareBacking(id, decl);
		}
		const keys = Object.entries(decls.keys ?? {});
		for (const [id] of keys) home.ensure(id);
		for (const [id, decl] of keys) home.declareKey(id, decl);
		for (const [id] of keys) {
			const have = home.get(id)!.keys;
			const add = [SOURCE, MARKDOWN].filter((k) => !have.includes(k));
			if (add.length) home.setKeys(id, [...add, ...have]);
		}
	});
}

export function openWorld(options: WorldOptions = {}): World {
	const root = options.root ?? REPO_ROOT;
	const dataDir = resolve(options.dataDir ?? process.env.ARC_DATA_DIR ?? join(root, "data"));
	const keysDir = resolve(options.keysDir ?? process.env.ARC_KEYS_DIR ?? join(REPO_ROOT, "keys"));
	const home = new Home(join(dataDir, "home.sqlite3"));
	const world: World = {
		home, dataDir, keysDir,
		links: new Links(join(dataDir, "links.sqlite3"), home),
		receipts: new Receipts(join(dataDir, "receipts.sqlite3")),
		sources: new KeySources(keysDir, join(dataDir, "variants")),
		root,
		python: options.python ?? process.env.ARC_PYTHON ?? "python3",
		harnesses: options.harnesses ?? HARNESSES,
		agentTimeoutMs: options.agentTimeoutMs ?? 600_000,
	};
	declare(world, {
		backings: {
			keys: { location: keysDir },
			links: { location: join(dataDir, "links.sqlite3") },
			receipts: { location: join(dataDir, "receipts.sqlite3"), scope: { receipts: "id" } },
		},
		keys: {
			[MARKDOWN]: { type: "markdown", backing: "keys" },
			receipt: { type: "sqlite", backing: "receipts" },
			about: { type: "graph", backing: "links" },
			variantOf: { type: "graph", backing: "links" },
			during: { type: "graph", backing: "links" },
		},
	});
	home.transaction(() => {
		home.ensure(HOME_ARC);
		const have = home.get(HOME_ARC)!.keys;
		if (!have.includes(FIND)) home.setKeys(HOME_ARC, [FIND, ...have]);
	});
	return world;
}

export function closeWorld(world: World): void {
	world.home.close();
	world.links.close();
	world.receipts.close();
}
