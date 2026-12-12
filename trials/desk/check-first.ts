/** Reopen the independent first draft from a reviewed, private local capture. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ask } from "../../src/core/ask.ts";
import { REPO_ROOT } from "../../src/core/world.ts";
import { openDraft } from "../../src/draft-world.ts";

process.chdir(REPO_ROOT);
const raw = readFileSync(join(homedir(), ".local/share/arc-eval-author/2026-12-12/first.json"));
assert.equal(createHash("sha256").update(raw).digest("hex"), "a5d03928f8c85ad289d3e6b7efe8b7f6d4fcaef8fa3ba84aa501b4e7ce447d01");
const draft = openDraft(JSON.parse(raw.toString()));
try {
	const read = (key: string, args = {}) => {
		const a = ask(draft.world, "step4Spike", key, args);
		assert.equal(a.status, "ok", a.receipt.error);
		const value = a.value as any;
		assert.equal(value.status, "ok");
		return value;
	};
	const audit = read("step4Design").audit;
	const stats = read("step4Stats", { by: [], metrics: [] }).groups[0];
	assert.deepEqual([audit.expected, stats.n, stats.correct], [360, 360, 344]);
	const failure = read("step4Rows", { where: { task: "adapt-1", arm: "P", run: 1 } }).rows[0];
	const { trace } = read("step4Trace", { id: failure.id });
	assert.equal(trace.status, "ok");
	assert.match(trace.delivered, /textSize · source/);
	const pairs = read("step4Pairs");
	assert.equal(pairs.pairs, 72);
	console.log({ listed: draft.world.home.get("step4Spike")?.keys, stats, attempt: failure.id,
		entry: trace.systemEntry, inputDelta: pairs.sumDelta,
		withoutAdapt6: read("step4Pairs", { omit: { task: "adapt-6" } }).sumDelta });
} finally { draft.close(); }
