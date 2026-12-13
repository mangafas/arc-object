/**
 * Evidence integrity. Each saved attempt is sealed when it is written: two receipts
 * linked `about` its attempt arc hold the SHA-256 of the record without its trace and of
 * the trace. Verification recomputes everything from the bytes on disk and never trusts
 * a stored total.
 *
 * The evaluationRun key lists the slots and their files ({view:"verify"}), then runs this
 * file. The desk and the key both read it through that view.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ask, canonical, fingerprint } from "../core/ask.ts";
import { isId } from "../core/home.ts";
import { receiptId, type Receipt } from "../core/receipts.ts";
import type { Json } from "../core/runners.ts";
import { REPO_ROOT, type World } from "../core/world.ts";
import { derive } from "./save.ts";

/** Frozen published attempts and the receipts that seal them. Tracked, read-only. */
export const EVIDENCE = join(REPO_ROOT, "evidence");

export function attemptArc(evaluation: string, id: string) {
	const arc = "attempt." + evaluation + "." + id;
	if (!isId(arc)) throw new Error("Invalid attempt arc: " + arc);
	return arc;
}

/** The record seal and the trace seal. Asking twice keeps the first receipt. */
export function sealAttempt(world: World, evaluation: string, id: string) {
	const arc = attemptArc(evaluation, id);
	world.home.ensure(arc);
	const keys = world.home.get(arc)!.keys;
	if (!keys.includes("evaluationRun")) world.home.setKeys(arc, [...keys, "evaluationRun"]);
	return [ask(world, arc, "evaluationRun", {}, { askId: arc }), ask(world, arc, "evaluationRun", { view: "trace" }, { askId: arc + "/trace" })]
		.map((answer) => {
			if (answer.status === "error") throw new Error(answer.receipt.error ?? "Unsealed attempt");
			return answer.receipt;
		});
}

/** Put the tracked seal receipts into this home, as arcs linked `about` their attempt arcs. */
export function adoptEvidence(world: World, evidence = EVIDENCE) {
	const path = join(evidence, "receipts.json");
	if (!existsSync(path)) return 0;
	let added = 0;
	for (const receipt of JSON.parse(readFileSync(path, "utf8")) as Receipt[]) {
		if (!world.home.has(receipt.arc.slice(8, receipt.arc.lastIndexOf(".")))) continue;
		world.home.ensure(receipt.arc);
		const keys = world.home.get(receipt.arc)!.keys;
		if (!keys.includes("evaluationRun")) world.home.setKeys(receipt.arc, [...keys, "evaluationRun"]);
		if (world.receipts.append(receipt)) added++;
		if (world.home.ensure(receipt.id)) world.home.setKeys(receipt.id, ["receipt", "about"]);
		world.links.link(receipt.id, "about", receipt.arc);
	}
	return added;
}

type Level = "red" | "unknown";
export type Reason = { level: Level; code: string; detail: string };
export type Verdict = {
	id: string;
	arc: string;
	state: "ok" | "red" | "unknown";
	contaminated: boolean;
	/** False when the responses may be incomplete or rewritten: no trace, requests without a response, or a broken seal. */
	usageKnown: boolean;
	derived: ReturnType<typeof derive> | null;
	reasons: Reason[];
};
export type Slot = {
	id: string;
	layout: "attempt" | "legacy" | "standalone" | null;
	record: string | null;
	state: string | null;
	/** A record should exist: the slot reported a terminal state, or the frozen schedule lists it. */
	expected: boolean;
	question?: string;
};
export type Input = {
	evaluation: string;
	definition: string;
	dataDir: string;
	evidence: string;
	frozen: boolean;
	scorer: { key: string; path: string };
	snapshotRoot?: string;
	slots: Slot[];
};

/** The evaluation's results, through the key that lists its files. */
export function verify(world: World, evaluation: string, options: { snapshotRoot?: string } = {}) {
	const answer = ask(world, evaluation, "evaluationRun", { view: "verify", ...options });
	if (answer.status !== "ok") throw new Error(answer.receipt.error ?? "No verification");
	return answer.value as unknown as { attempts: Verdict[]; counts: Record<string, number> };
}

const hex = (bytes: Buffer) => fingerprint(bytes.toString("utf8"));

function seals(input: Input) {
	const tracked = new Map<string, Receipt>();
	const file = join(input.evidence, "receipts.json");
	if (existsSync(file)) for (const r of JSON.parse(readFileSync(file, "utf8")) as Receipt[]) tracked.set(r.id, r);
	const path = join(input.dataDir, "receipts.sqlite3");
	const db = existsSync(path) ? new DatabaseSync(path, { readOnly: true }) : null;
	const query = db?.prepare("select output, status from receipts where id = ?");
	return {
		get(askId: string) {
			const id = receiptId(askId);
			const local = query?.get(id) as { output: string | null; status: string } | undefined;
			const r = input.frozen ? (tracked.get(id) ?? local) : (local ?? tracked.get(id));
			return r && r.status !== "error" && r.output ? r.output : undefined;
		},
		output(id: string) {
			const r = (query?.get(id) as { output: string | null } | undefined) ?? tracked.get(id);
			return r?.output ?? undefined;
		},
		close: () => db?.close(),
	};
}

/** Leaves a scorer compares: nested values and nested keys such as trader names. Top-level field names are not answers. */
function answers(value: Json, top = true): (string | number)[] {
	if (value && typeof value === "object" && !Array.isArray(value))
		return Object.entries(value).flatMap(([k, v]) => [...(top ? [] : [k]), ...answers(v, false)]);
	if (Array.isArray(value)) return value.flatMap((v) => answers(v, false));
	return typeof value === "string" || typeof value === "number" ? [value] : [];
}

function strings(value: unknown): string[] {
	if (typeof value === "string") return [value];
	if (typeof value === "number") return [String(value)];
	if (value && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => [k, ...strings(v)]);
	return [];
}

/** Absolute value in cents, rounded half up like the scorer. */
function cents(text: string): bigint | null {
	const m = /^(\d+)(?:\.(\d+))?$/.exec(text);
	if (!m) return null;
	const frac = (m[2] ?? "").padEnd(3, "0");
	return BigInt(m[1]) * 100n + BigInt(frac.slice(0, 2)) + (Number(frac[2]) >= 5 ? 1n : 0n);
}

// A number in prose: optional sign or opening parenthesis, optional dollar sign, thousands separators.
// Digits joined to letters, dots, slashes or hyphens (ids, dates, versions) are not amounts.
const NUMBER = /(?<![\w.\-−\/])(?:[-−(+])?\$?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?![\w]|\.\d)/g;

function amounts(text: string) {
	const out = new Set<bigint>();
	for (const m of text.matchAll(NUMBER)) {
		const c = cents(m[1].replaceAll(",", "") + (m[2] ?? ""));
		if (c !== null) out.add(c);
	}
	return out;
}

function leaks(references: Json, given: { where: string; value: unknown }[]) {
	const hits: string[] = [];
	for (const { where, value } of given) {
		const texts = strings(value);
		const found = new Set(texts.flatMap((t) => [...amounts(t)]));
		for (const ref of answers(references)) {
			if (typeof ref === "number") {
				const c = cents(Math.abs(ref).toFixed(3));
				if (c !== null && found.has(c)) hits.push(ref + " in " + where);
			} else if (ref.trim()) {
				const pattern = new RegExp("(?<![A-Za-z0-9])" + ref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![A-Za-z0-9])");
				if (texts.some((t) => pattern.test(t))) hits.push(JSON.stringify(ref) + " in " + where);
			}
		}
	}
	return hits;
}

function without<T extends Record<string, unknown>>(value: T, key: string) {
	const { [key]: _, ...rest } = value;
	return rest;
}

export function verifySlots(input: Input): Verdict[] {
	const spec = JSON.parse(readFileSync(input.definition, "utf8"));
	const store = seals(input);
	const judgements = join(input.dataDir, "judgements", input.evaluation);
	const saved = existsSync(judgements)
		? readdirSync(judgements).filter((f) => f.endsWith(".json")).map((f) => join(judgements, f))
		: [];
	const assessments = saved.map((path) => ({ path, bytes: readFileSync(path), value: JSON.parse(readFileSync(path, "utf8")) }));
	const scorer = existsSync(input.scorer.path);
	try {
		return input.slots.flatMap((slot): Verdict[] => {
			const reasons: Reason[] = [];
			const flag = (level: Level, code: string, detail: string) => reasons.push({ level, code, detail });
			const arc = attemptArc(input.evaluation, slot.id);
			const done = (contaminated = false, usageKnown = false, derived: Verdict["derived"] = null): Verdict[] => {
				const state = reasons.some((r) => r.level === "red") ? "red" : reasons.length ? "unknown" : "ok";
				return [{ id: slot.id, arc, state, contaminated, usageKnown, derived, reasons }];
			};
			if (!slot.record || !existsSync(slot.record)) {
				if (!slot.expected) return [];
				flag("unknown", "missing record", "The slot reported a result but its saved record is missing.");
				return done();
			}
			const record = JSON.parse(readFileSync(slot.record, "utf8")) as Record<string, any>;
			const e = (slot.layout === "legacy" ? record.evidence : record) ?? {};
			const trace = e.trace ?? null;
			const base = slot.layout === "legacy" ? { ...record, evidence: without(e, "trace") } : without(record, "trace");

			// Seals. A record whose bytes differ from its seal was rewritten after it was saved.
			const sealed = store.get(arc);
			if (!sealed) flag("unknown", "unsealed", "No seal receipt for this record.");
			const rewritten = !!sealed && sealed !== fingerprint(canonical(base));
			if (rewritten) flag("red", "seal mismatch", "The record differs from its seal.");
			const traceSeal = store.get(arc + "/trace");
			if (trace === null) {
				flag("unknown", "missing trace", e.traceMissing ?? (traceSeal && traceSeal !== fingerprint("null") ? "The sealed trace was removed." : "No trace was saved."));
			} else if (!traceSeal) flag("unknown", "unsealed trace", "No seal receipt for this trace.");
			else if (traceSeal !== fingerprint(canonical(trace))) flag("red", "seal mismatch", "The trace differs from its seal.");

			// Derived usage. Any stored total is a cache of this.
			const responses = Array.isArray(e.responses) ? e.responses : [];
			const observed = typeof e.requests === "number" ? e.requests : Array.isArray(trace?.requests) ? trace.requests.length : undefined;
			const derived = derive({ responses, requests: observed ?? responses.length });
			if (observed !== undefined && observed > responses.length)
				flag("unknown", "unanswered requests", `${observed - responses.length} of ${observed} provider requests left no saved response.`);
			if (observed === undefined) flag("unknown", "unobserved requests", "The provider request count was not recorded.");
			// A rewritten record's responses are not the ones saved, so no total counts them.
			const usageKnown = !rewritten && trace !== null && observed !== undefined && observed <= responses.length && derived.inputTokens !== null;
			const state = slot.state && existsSync(slot.state) ? JSON.parse(readFileSync(slot.state, "utf8")) : null;
			if (state?.summary) {
				const differs = (Object.keys(derived) as (keyof typeof derived)[]).filter(
					(k) => k in state.summary && state.summary[k] !== derived[k],
				);
				if (differs.length)
					flag("red", "derived usage mismatch", differs.map((k) => `${k} derived ${derived[k]}, cached ${state.summary[k]}`).join("; "));
			}

			// Leak check over what the subject was shown before it acted: the prompt, the opening context
			// (held arcs' legends included) and inline material. A value it had to ask for, from the draft or
			// a backing, is a tool result, and computing the answer from data is allowed.
			const question = slot.question ?? e.slot?.question ?? e.question;
			const references = spec.references?.[question];
			let contaminated = false;
			if (references === undefined) flag("unknown", "no reference", "No reference values for this question.");
			else {
				const given = e.given ?? { prompt: e.prompt, hold: e.hold };
				const opening = given.opening?.length ? given.opening : trace?.requests?.[0];
				const sources: { where: string; value: unknown }[] = [
					{ where: "prompt", value: given.prompt },
					{ where: "held arcs", value: given.hold },
					{ where: "inline material", value: given.inline },
				];
				if (opening) sources.push({ where: "opening context", value: opening });
				else if (record.state === "completed" || responses.length)
					flag("unknown", "opening unavailable", "The opening context was not saved, so it could not be checked for reference values.");
				const hits = leaks(references, sources);
				if (hits.length) {
					contaminated = true;
					flag("red", "contaminated", "Reference value before the subject acted: " + hits.join("; "));
				}
			}

			// Inputs outside the repository can only be checked against a snapshot root.
			const snapshot = Object.entries((spec.snapshot ?? {}) as Record<string, string>);
			if (snapshot.length && !input.snapshotRoot)
				flag("unknown", "snapshot unchecked", `No snapshot root, so ${snapshot.length} snapshot inputs were not checked.`);
			for (const [file, hash] of input.snapshotRoot ? snapshot : []) {
				const path = join(input.snapshotRoot!, file);
				if (!existsSync(path)) flag("unknown", "snapshot missing", file + " is not under the snapshot root.");
				else if (hex(readFileSync(path)) !== "sha256:" + hash) flag("red", "snapshot changed", file + " differs from the definition.");
			}

			if (!scorer) flag("unknown", "scorer missing", `The ${input.scorer.key} key has no source, so grades cannot be re-derived.`);
			for (const j of assessments) {
				if (j.value.attempt !== slot.id) continue;
				const output = store.output(j.value.outputReceipt);
				if (!output) flag("unknown", "unsealed judgement", j.value.id + " has no seal receipt.");
				else if (output !== hex(j.bytes)) flag("red", "seal mismatch", j.value.id + " differs from its seal.");
			}
			return done(contaminated, usageKnown, derived);
		});
	} finally {
		store.close();
	}
}

export function summarize(attempts: Verdict[]) {
	const counts: Record<string, number> = { ok: 0, red: 0, unknown: 0, contaminated: 0 };
	for (const a of attempts) {
		counts[a.state]++;
		if (a.contaminated) counts.contaminated++;
	}
	return { attempts, counts };
}

if (import.meta.main) {
	const input = JSON.parse(readFileSync(0, "utf8")) as Input;
	process.stdout.write(JSON.stringify(summarize(verifySlots(input))));
}
