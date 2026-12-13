/**
 * Freeze published attempts into the tracked evidence folder, then seal them.
 *
 *   node src/evaluation/freeze.ts <source-home> [standalone-dir]
 *
 * The source home holds evaluations/<arc>/<id>/result.json. The records keep only what
 * trace.ts keeps. The provider session id becomes its digest and each ask drops the
 * askId that embeds it. Any credential pattern left aborts the freeze.
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { canonical, fingerprint } from "../core/ask.ts";
import { closeWorld, REPO_ROOT } from "../core/world.ts";
import { openEvaluator } from "./open.ts";
import { EVIDENCE, sealAttempt } from "./verify.ts";

const SECRET = /sk-|Bearer |encrypted_content|refresh_token|access_token|api[_-]?key|authorization/i;

type Removed = Record<string, number>;

function strip(evidence: Record<string, any>, removed: Removed) {
	const out = { ...evidence };
	if (typeof out.conversation === "string" && !out.conversation.startsWith("sha256:")) {
		out.conversation = fingerprint(out.conversation);
		removed["conversation (provider session id, replaced by its SHA-256)"] = (removed["conversation (provider session id, replaced by its SHA-256)"] ?? 0) + 1;
	}
	if (Array.isArray(out.asks))
		out.asks = out.asks.map(({ askId, ...ask }: Record<string, unknown>) => {
			if (askId !== undefined) removed["asks[].askId (embeds the provider session id)"] = (removed["asks[].askId (embeds the provider session id)"] ?? 0) + 1;
			return ask;
		});
	return out;
}

function write(path: string, value: unknown) {
	const text = canonical(value);
	if (SECRET.test(text)) throw new Error("Credential pattern left in " + path);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, text);
}

export function freeze(source: string, standaloneDir = dirname(source), evidence = EVIDENCE) {
	const records = JSON.parse(readFileSync(join(REPO_ROOT, "universes/evaluations/frozen/records.json"), "utf8"));
	const removed: Removed = {};
	const copied: string[] = [];
	for (const [arc, frozen] of Object.entries(records) as [string, { records?: string; standalone?: Record<string, { file: string }> }][]) {
		if (!frozen.records) continue;
		const target = join(evidence, basename(frozen.records));
		const from = join(source, "evaluations", arc);
		for (const id of readdirSync(from).sort()) {
			const file = join(from, id, "result.json");
			if (!existsSync(file)) continue;
			const record = JSON.parse(readFileSync(file, "utf8"));
			write(join(target, id, "result.json"), { ...record, evidence: strip(record.evidence, removed) });
			copied.push(arc + "/" + id);
		}
		for (const [id, { file }] of Object.entries(frozen.standalone ?? {})) {
			write(join(target, file), strip(JSON.parse(readFileSync(join(standaloneDir, file), "utf8")), removed));
			copied.push(arc + "/" + id);
		}
	}
	// Seal with the write-time procedure, in a throwaway home, then keep only the receipts.
	const home = mkdtempSync(join(tmpdir(), "freeze-"));
	const world = openEvaluator(home);
	try {
		const receipts = copied.flatMap((name) => {
			const [arc, id] = name.split("/");
			return sealAttempt(world, arc, id);
		});
		writeFileSync(join(evidence, "receipts.json"), JSON.stringify(receipts, null, 1) + "\n");
	} finally {
		closeWorld(world);
		rmSync(home, { recursive: true, force: true });
	}
	return { copied, removed };
}

if (import.meta.main) {
	const [source, standalone] = process.argv.slice(2);
	if (!source) throw new Error("usage: node src/evaluation/freeze.ts <source-home> [standalone-dir]");
	console.log(JSON.stringify(freeze(source, standalone), null, 2));
}
