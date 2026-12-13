/**
 * The one verb. `ask(arc, key, args?)` gives the representation.
 *
 * Authority runs one way. The arc's list decides what it has: an unknown arc
 * or an unlisted key is refused before any backing is touched, and a listed
 * key with nothing behind it is empty.
 *
 * Every ask leaves a receipt, and the receipt is an arc.
 */
import { createHash } from "node:crypto";
import { FIND, HOME_ARC, SOURCE, type Type } from "./home.ts";
import { find } from "./find.ts";
import { type Receipt, receiptId, type Status } from "./receipts.ts";
import { type Args, type Json, RUNNERS } from "./runners.ts";
import { resolveBacking, type World } from "./world.ts";

export interface Answer {
	status: Status;
	/** The representation. `null` when refused or failed. */
	value: Json;
	receipt: Receipt;
}

export interface AskOptions {
	/** Run this source in place of the key's own. The arc must still list the key. The source becomes a variant arc. */
	source?: string;
	/** Caller's id for this ask. One receipt per ask id. */
	askId?: string;
	/** The arc of the conversation this ask happens in. The receipt is linked `during` it. */
	during?: string;
	/** Cancels a running agent ask. */
	signal?: AbortSignal;
}

export function canonical(value: unknown): string {
	if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
	if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
	const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined);
	entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
	return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
}

export function fingerprint(text: string): string {
	return `sha256:${createHash("sha256").update(text).digest("hex")}`;
}

/** The representation as the text that would land in a window. */
export function render(value: Json): string {
	return typeof value === "string" ? value : canonical(value);
}

function isEmpty(value: Json): boolean {
	return value === null || value === "" || (Array.isArray(value) && value.length === 0);
}

const BUILTIN = fingerprint("builtin");

/** The id of the variant arc that proxies `key` with this source. Same source, same arc. */
export function variantId(key: string, source: string): string {
	return `${key}.v${fingerprint(source).slice(7, 19)}`;
}

interface Pending {
	started: number;
	receipt: Receipt;
}

function run(world: World, receipt: Receipt, args: Args, options: AskOptions, allowAgent: boolean): Json | Promise<Json> {
	const { arc, key } = receipt;
	const subject = world.home.get(arc);
	if (!subject) {
		receipt.status = "unknown-arc";
		return null;
	}
	if (!subject.keys.includes(key)) {
		receipt.status = "unlisted";
		return null;
	}
	if (!args || typeof args !== "object" || Array.isArray(args)) throw new Error("args must be a JSON object");
	if (key === SOURCE || key === FIND) {
		receipt.type = "builtin";
		receipt.source = BUILTIN;
		if (options.source !== undefined) throw new Error(`\`${key}\` is built in and has no variants`);
		if (key === SOURCE) return world.sources.read(arc) ?? "";
		return arc === HOME_ARC ? find(world, args) : [];
	}
	const decl = world.home.key(key);
	if (!decl) throw new Error(`listed key is not declared: ${key}`);
	const { type } = decl;
	receipt.type = type;
	const own = world.sources.read(key);
	let source = own;
	if (options.source !== undefined && options.source !== own) {
		if (world.variants === false) throw new Error("variants disabled in this home");
		source = options.source;
		receipt.variant = mintVariant(world, key, type, decl.backing, source);
	}
	if (source === undefined) return null;
	receipt.source = fingerprint(source);
	const backing = decl.backing === undefined ? undefined : world.home.backing(decl.backing);
	const { dataDir, python, harnesses, agentTimeoutMs } = world;
	if (type === "agent" && !allowAgent) throw new Error(`${key} is an ${type} key and has to be awaited: use askAsync`);
	return RUNNERS[type](source, arc, args, {
		dataDir, python, harnesses, agentTimeoutMs, signal: options.signal,
		backing: backing && resolveBacking(world, backing),
	});
}

/** A variant is an arc: it lists `source` and `variantOf`, links to the key it proxies, and has that key's type and backing. */
function mintVariant(world: World, key: string, type: Type, backing: string | undefined, source: string): string {
	const id = variantId(key, source);
	world.home.transaction(() => {
		if (world.home.ensure(id)) {
			world.sources.write(id, type, source);
			world.home.declareKey(id, { type, ...(backing ? { backing } : {}) });
			world.home.setKeys(id, [SOURCE, "variantOf"]);
		}
	});
	world.links.link(id, "variantOf", key);
	return id;
}

function finish(world: World, pending: Pending, value: Json, error?: unknown, during?: string): Answer {
	const { receipt } = pending;
	if (error !== undefined) {
		value = null;
		receipt.status = "error";
		receipt.error = error instanceof Error ? error.message : String(error);
	} else if (receipt.status === "ok") {
		const text = render(value);
		receipt.output = fingerprint(text);
		receipt.bytes = Buffer.byteLength(text);
		receipt.status = isEmpty(value) ? "empty" : "ok";
	}
	receipt.ms = Math.round((performance.now() - pending.started) * 1000) / 1000;
	receipt.at = new Date().toISOString();
	keep(world, receipt, during);
	return { status: receipt.status, value, receipt };
}

/** Append the receipt and make it an arc. Every step is idempotent, so a replay after a crash finishes the job and adds nothing. */
function keep(world: World, receipt: Receipt, during?: string): void {
	world.receipts.append(receipt);
	const linkDuring = during !== undefined && world.home.has(during);
	world.home.transaction(() => {
		if (world.home.ensure(receipt.id)) world.home.setKeys(receipt.id, linkDuring ? ["receipt", "about", "during"] : ["receipt", "about"]);
	});
	if (world.home.has(receipt.arc)) world.links.link(receipt.id, "about", receipt.arc);
	if (linkDuring) world.links.link(receipt.id, "during", during);
}

function emptyReceipt(arc: string, key: string, args: Args, options: AskOptions): Receipt {
	return {
		id: receiptId(options.askId),
		arc,
		key,
		type: null,
		source: null,
		input: fingerprint(canonical({ arc, args })),
		output: null,
		ms: 0,
		bytes: 0,
		status: "ok",
		at: "",
		...(options.askId ? { askId: options.askId } : {}),
	};
}

/** Whether this ask has to be awaited (an agent key). False when it would be refused. */
export function isBackground(world: World, arc: string, key: string): boolean {
	if (!world.home.get(arc)?.keys.includes(key)) return false;
	return world.home.key(key)?.type === "agent";
}

function execute(world: World, arc: string, key: string, args: Args, options: AskOptions, allowAgent: boolean) {
	const pending = { started: performance.now(), receipt: emptyReceipt(arc, key, args, options) };
	const done = (value: Json) => finish(world, pending, value, undefined, options.during);
	const failed = (error: unknown) => finish(world, pending, null, error, options.during);
	let value;
	try {
		value = run(world, pending.receipt, args, options, allowAgent);
	} catch (error) {
		return failed(error);
	}
	return value instanceof Promise ? value.then(done, failed) : done(value);
}

export function ask(world: World, arc: string, key: string, args: Args = {}, options: AskOptions = {}): Answer {
	return execute(world, arc, key, args, options, false) as Answer;
}

export async function askAsync(world: World, arc: string, key: string, args: Args = {}, options: AskOptions = {}): Promise<Answer> {
	return execute(world, arc, key, args, options, true);
}
