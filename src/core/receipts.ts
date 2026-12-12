/**
 * Receipts. Every ask leaves one: one row here and one arc in the home,
 * linked `about` the arc that was asked. The row is data, so it lives here
 * and not in the home. The arc reads it back through the `receipt` key.
 *
 * Exactly once per ask id: a rerun of the same ask (a replay after a crash)
 * writes nothing the second time.
 */
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Type } from "./home.ts";

export type Status = "ok" | "empty" | "unknown-arc" | "unlisted" | "error";

export interface Receipt {
	/** The receipt's own arc id. */
	id: string;
	arc: string;
	key: string;
	/** The key's type, `builtin` for `source` and `find`, null when refused before the key was known. */
	type: Type | "builtin" | null;
	/** Fingerprint of the source that ran. */
	source: string | null;
	/** Fingerprint of the input: the arc id and args. */
	input: string;
	/** Fingerprint of the output. */
	output: string | null;
	ms: number;
	bytes: number;
	status: Status;
	error?: string;
	/** Set when the caller's own source ran: the variant arc that proxies the key. */
	variant?: string;
	/** Caller's id for this ask; one receipt per ask id. */
	askId?: string;
	at: string;
}

export function receiptId(askId?: string): string {
	const tail = askId ? createHash("sha256").update(askId).digest("hex").slice(0, 24) : randomUUID().replaceAll("-", "").slice(0, 24);
	return `receipt.${tail}`;
}

const COLUMNS = ["id", "arc", "key", "type", "source", "input", "output", "ms", "bytes", "status", "error", "variant", "ask_id", "at"] as const;

export class Receipts {
	readonly db: DatabaseSync;

	constructor(path: string) {
		if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
		this.db = new DatabaseSync(path);
		this.db.exec(`
			pragma journal_mode = wal;
			pragma synchronous = full;
			create table if not exists receipts (
				seq integer primary key autoincrement,
				id text not null unique, arc text not null, key text not null, type text,
				source text, input text not null, output text, ms real not null, bytes integer not null,
				status text not null, error text, variant text, ask_id text unique, at text not null
			);
			create table if not exists last_sync (id integer primary key, report text not null);
			create index if not exists receipts_by_arc on receipts (arc, seq);
		`);
	}

	/** Append a receipt. False when its ask id is already here. */
	append(r: Receipt): boolean {
		const values = [r.id, r.arc, r.key, r.type, r.source, r.input, r.output, r.ms, r.bytes, r.status, r.error ?? null, r.variant ?? null, r.askId ?? null, r.at];
		const sql = `insert or ignore into receipts (${COLUMNS.map((c) => `"${c}"`).join(", ")}) values (${COLUMNS.map(() => "?").join(", ")})`;
		return Number(this.db.prepare(sql).run(...values).changes) > 0;
	}

	get(id: string): Receipt | undefined {
		const row = this.db.prepare("select * from receipts where id = ?").get(id);
		return row && toReceipt(row);
	}

	all(): Receipt[] {
		return this.db.prepare("select * from receipts order by seq").all().map(toReceipt);
	}

	close(): void {
		this.db.close();
	}
}

function toReceipt(row: Record<string, unknown>): Receipt {
	const r: Receipt = {
		id: row.id as string,
		arc: row.arc as string,
		key: row.key as string,
		type: (row.type as Receipt["type"]) ?? null,
		source: (row.source as string) ?? null,
		input: row.input as string,
		output: (row.output as string) ?? null,
		ms: row.ms as number,
		bytes: row.bytes as number,
		status: row.status as Status,
		at: row.at as string,
	};
	if (row.error) r.error = row.error as string;
	if (row.variant) r.variant = row.variant as string;
	if (row.ask_id) r.askId = row.ask_id as string;
	return r;
}
