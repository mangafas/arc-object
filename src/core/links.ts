/**
 * The links store: the backing of the graph type. A link is
 * `(from, kind, to)`. Both ends are arcs in the home. Graph keys read links
 * from either end; writing a link is not an ask.
 */
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Home } from "./home.ts";

const KIND = /^[A-Za-z][A-Za-z0-9_]*$/;

export class Links {
	readonly db: DatabaseSync;
	readonly home: Home;

	constructor(path: string, home: Home) {
		if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
		this.home = home;
		this.db = new DatabaseSync(path);
		this.db.exec(`
			pragma journal_mode = wal;
			pragma synchronous = normal;
			create table if not exists links (
				"from" text not null, kind text not null, "to" text not null,
				primary key ("from", kind, "to")
			) without rowid;
			create index if not exists links_by_to on links ("to", kind, "from");
		`);
	}

	link(from: string, kind: string, to: string): void {
		if (!KIND.test(kind)) throw new Error(`not a link kind: ${JSON.stringify(kind)}`);
		for (const end of [from, to]) if (!this.home.has(end)) throw new Error(`unknown arc: ${end}`);
		this.db.prepare(`insert or ignore into links ("from", kind, "to") values (?, ?, ?)`).run(from, kind, to);
	}

	unlink(from: string, kind: string, to: string): void {
		this.db.prepare(`delete from links where "from" = ? and kind = ? and "to" = ?`).run(from, kind, to);
	}

	/** Arcs this arc links to with `kind`. */
	out(arc: string, kind: string): string[] {
		return this.db.prepare(`select "to" as id from links where "from" = ? and kind = ? order by 1`).all(arc, kind).map((r) => r.id as string);
	}

	/** Arcs that link to this arc with `kind`. */
	in(arc: string, kind: string): string[] {
		return this.db.prepare(`select "from" as id from links where "to" = ? and kind = ? order by 1`).all(arc, kind).map((r) => r.id as string);
	}

	/** Every link touching this arc, either end. */
	around(arc: string): { out: { kind: string; to: string }[]; in: { kind: string; from: string }[] } {
		return {
			out: this.db.prepare(`select kind, "to" from links where "from" = ? order by kind, "to"`).all(arc).map((r) => ({ kind: r.kind as string, to: r.to as string })),
			in: this.db.prepare(`select kind, "from" from links where "to" = ? order by kind, "from"`).all(arc).map((r) => ({ kind: r.kind as string, from: r.from as string })),
		};
	}

	close(): void {
		this.db.close();
	}
}
