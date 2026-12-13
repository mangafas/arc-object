import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as delay } from "node:timers/promises";
import type { Attempt } from "./attempt.ts";

export function read<T>(path: string): T | undefined {
	return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : undefined;
}

export function save(path: string, value: unknown) {
	const temp = path + "." + randomUUID();
	writeFileSync(temp, JSON.stringify(value), { mode: 0o600, flush: true });
	renameSync(temp, path);
	const dir = openSync(dirname(path), "r");
	try {
		fsyncSync(dir);
	} finally {
		closeSync(dir);
	}
}

// SQLite releases the writer lock on process death. Yield between attempts so
// another caller in the same event loop can finish its provider request.
export async function exclusive<T>(folder: string, work: () => Promise<T>) {
	mkdirSync(folder, { recursive: true, mode: 0o700 });
	const db = new DatabaseSync(join(folder, "dispatch.sqlite"));
	try {
		for (;;) {
			try {
				db.exec("BEGIN IMMEDIATE");
				break;
			} catch (error) {
				if ((error as { errcode?: number }).errcode !== 5) throw error;
				await delay(30);
			}
		}
		return await work();
	} finally {
		db.close();
	}
}

export type Caps = { maxSessions?: number; maxInputTokens?: number; maxCostUsd?: number };

/** Totals for one attempt, always computed from its responses. A request without a response leaves them unknown. */
export function derive(attempt: Pick<Attempt, "responses" | "requests">) {
	const { responses } = attempt;
	const requests = attempt.requests ?? responses.length;
	const answered = responses.length > 0 && requests <= responses.length;
	function sum(values: (number | undefined)[]) {
		return answered && values.every((v) => Number.isFinite(v) && v! >= 0)
			? values.reduce<number>((a, b) => a + b!, 0)
			: null;
	}
	return {
		requests,
		responses: responses.length,
		inputTokens: sum(responses.flatMap(({ usage: u }) => [u?.input, u?.cacheRead, u?.cacheWrite])),
		outputTokens: sum(responses.map((r) => r.usage?.output)),
		costUsd: sum(responses.map((r) => r.usage?.cost?.total)),
	};
}

export function usage(attempts: Attempt[], sessions: number) {
	const each = attempts.map(derive);
	const known = attempts.length === sessions;
	function sum(values: (number | null)[]) {
		return known && values.every((v) => v !== null) ? values.reduce<number>((a, b) => a + b!, 0) : null;
	}
	return {
		sessions,
		inputTokens: sum(each.map((d) => d.inputTokens)),
		costUsd: sum(each.map((d) => d.costUsd)),
	};
}

export function limit(caps: Caps, used: ReturnType<typeof usage>, after = false) {
	for (const [name, value] of [
		["maxSessions", used.sessions],
		["maxInputTokens", used.inputTokens],
		["maxCostUsd", used.costUsd],
	] as const) {
		const cap = caps[name];
		if (cap === undefined) continue;
		if (value === null) return name + " usage unknown";
		if (after ? value > cap : value >= cap) return name + (after ? " exceeded" : " reached");
	}
	return null;
}
