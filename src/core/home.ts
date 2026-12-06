/**
 * The home: the one place ids are created. It holds ids and declarations:
 * which keys each arc lists, which arcs are keys (with their type and
 * backing), and which arcs are backings (with where their data lives). It
 * holds no represented data.
 */
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";

export const TYPES = ["markdown", "sqlite", "code", "agent", "graph"] as const;
export type Type = (typeof TYPES)[number];

/** Types whose runner takes long enough that it has to be awaited. */
export const BACKGROUND_TYPES: readonly Type[] = ["agent"];

/** The built-in keys. They sit at the bottom and are not arcs. */
export const SOURCE = "source";
export const FIND = "find";
/** The key that gives a key's meaning. Core relies on it, so core declares it. */
export const MARKDOWN = "markdown";
export const BUILTIN_KEYS: readonly string[] = [SOURCE, FIND];

/** The arc that lists `find`. */
export const HOME_ARC = "home";

export interface Arc {
	id: string;
	keys: string[];
}

export interface KeyDecl {
	type: Type;
	/** The backing arc this key reads, if it reads data. */
	backing?: string;
}

export interface BackingDecl {
	/** Where the data already lives: a file or folder path. */
	location: string;
	/** sqlite only: for each table a key may read, the column that holds the arc's id. */
	scope?: Record<string, string>;
}

export interface ListOptions {
	/** Substring of the id. */
	query?: string;
	/** Only arcs that list this key. */
	key?: string;
	limit?: number;
	offset?: number;
}

const ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/;

export function isId(id: string): boolean {
	return ID.test(id) && !id.includes("..");
}

export function assertId(id: string): void {
	if (!isId(id)) throw new Error(`not a valid arc id: ${JSON.stringify(id)}`);
}

export class Home {
	readonly db: DatabaseSync;
	private readonly s: Record<string, StatementSync>;

	constructor(path: string) {
		if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
		this.db = new DatabaseSync(path);
		this.db.exec(`
			pragma journal_mode = wal;
			pragma synchronous = normal;
			pragma foreign_keys = on;
			create table if not exists arcs (id text primary key) without rowid;
			create table if not exists listings (
				arc text not null references arcs(id), pos integer not null, key text not null,
				primary key (arc, pos)
			) without rowid;
			create index if not exists listings_by_key on listings (key, arc);
			create table if not exists keys (
				arc text primary key references arcs(id), type text not null, backing text references arcs(id)
			) without rowid;
			create table if not exists backings (
				arc text primary key references arcs(id), location text not null, scope text
			) without rowid;
		`);
		const p = (sql: string) => this.db.prepare(sql);
		this.s = {
			insert: p("insert into arcs (id) values (?)"),
			insertIfMissing: p("insert or ignore into arcs (id) values (?)"),
			has: p("select 1 from arcs where id = ?"),
			listed: p("select key from listings where arc = ? order by pos"),
			clear: p("delete from listings where arc = ?"),
			list: p("insert into listings (arc, pos, key) values (?, ?, ?)"),
			key: p("select type, backing from keys where arc = ?"),
			setKey: p("insert into keys (arc, type, backing) values (?, ?, ?) on conflict (arc) do update set type = excluded.type, backing = excluded.backing"),
			backing: p("select location, scope from backings where arc = ?"),
			setBacking: p("insert into backings (arc, location, scope) values (?, ?, ?) on conflict (arc) do update set location = excluded.location, scope = excluded.scope"),
			count: p("select count(*) as n from arcs"),
			allKeys: p("select arc from keys order by arc"),
		};
	}

	/** Run many writes as one transaction. Nested calls join the outer one. */
	transaction<T>(fn: () => T): T {
		if (this.db.isTransaction) return fn();
		this.db.exec("begin");
		try {
			const out = fn();
			this.db.exec("commit");
			return out;
		} catch (error) {
			this.db.exec("rollback");
			throw error;
		}
	}

	has(id: string): boolean {
		return this.s.has.get(id) !== undefined;
	}

	/** Create an arc. Throws if the id exists. */
	create(id: string): Arc {
		assertId(id);
		if (this.has(id)) throw new Error(`arc exists: ${id}`);
		this.s.insert.run(id);
		return { id, keys: [] };
	}

	/** Create an arc unless it exists. Returns whether it was created. */
	ensure(id: string): boolean {
		assertId(id);
		return Number(this.s.insertIfMissing.run(id).changes) > 0;
	}

	get(id: string): Arc | undefined {
		if (!this.has(id)) return undefined;
		return { id, keys: this.s.listed.all(id).map((r) => r.key as string) };
	}

	/** Replace an arc's list. Every listed key is either built in or a declared key arc. */
	setKeys(id: string, keys: string[]): Arc {
		if (!this.has(id)) throw new Error(`unknown arc: ${id}`);
		const seen = new Set<string>();
		for (const key of keys) {
			if (seen.has(key)) throw new Error(`key listed twice on ${id}: ${key}`);
			seen.add(key);
			if (BUILTIN_KEYS.includes(key)) continue;
			if (!this.key(key)) throw new Error(`not a key: ${key}`);
		}
		if (keys.includes(SOURCE) && !this.key(id)) throw new Error(`only a key lists \`source\`: ${id}`);
		this.transaction(() => {
			this.s.clear.run(id);
			keys.forEach((key, pos) => this.s.list.run(id, pos, key));
		});
		return { id, keys: [...keys] };
	}

	/** Declare an arc to be a key. */
	declareKey(id: string, decl: KeyDecl): void {
		if (!this.has(id)) throw new Error(`unknown arc: ${id}`);
		if (!TYPES.includes(decl.type)) throw new Error(`unknown type: ${decl.type}`);
		if (decl.backing !== undefined && !this.backing(decl.backing)) throw new Error(`not a backing: ${decl.backing}`);
		this.s.setKey.run(id, decl.type, decl.backing ?? null);
	}

	key(id: string): KeyDecl | undefined {
		const row = this.s.key.get(id);
		if (!row) return undefined;
		return { type: row.type as Type, ...(row.backing ? { backing: row.backing as string } : {}) };
	}

	/** Every key arc, sorted. */
	keys(): string[] {
		return this.s.allKeys.all().map((r) => r.arc as string);
	}

	/** Declare an arc to be a backing. */
	declareBacking(id: string, decl: BackingDecl): void {
		if (!this.has(id)) throw new Error(`unknown arc: ${id}`);
		this.s.setBacking.run(id, decl.location, decl.scope ? JSON.stringify(decl.scope) : null);
	}

	backing(id: string): BackingDecl | undefined {
		const row = this.s.backing.get(id);
		if (!row) return undefined;
		return { location: row.location as string, ...(row.scope ? { scope: JSON.parse(row.scope as string) } : {}) };
	}

	list(options: ListOptions = {}): string[] {
		const where: string[] = [];
		const params: (string | number)[] = [];
		const byKey = options.key !== undefined;
		const col = byKey ? "l.arc" : "a.id";
		if (byKey) {
			where.push("l.key = ?");
			params.push(options.key!);
		}
		if (options.query) {
			where.push(`instr(${col}, ?) > 0`);
			params.push(options.query);
		}
		params.push(options.limit ?? -1, options.offset ?? 0);
		const sql = `select ${col} as id from ${byKey ? "listings l" : "arcs a"}${where.length ? ` where ${where.join(" and ")}` : ""} order by ${col} limit ? offset ?`;
		return this.db.prepare(sql).all(...params).map((r) => r.id as string);
	}

	count(): number {
		return this.s.count.get()!.n as number;
	}

	close(): void {
		this.db.close();
	}
}
