/**
 * Audit an Energy transfer study from the tracked evidence. Verify checks seals, derived
 * usage, contamination and missing evidence. Replay then checks each record's internal
 * consistency: rescored grade, ask receipts against retrieved values, provider tool text
 * against Pi requests.
 *
 *   node trials/energy/transfer/audit.ts [followup] [--snapshot-root <dir>]
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ask } from "../../../src/core/ask.ts";
import { closeWorld } from "../../../src/core/world.ts";
import { openEvaluator } from "../../../src/evaluation/open.ts";
import { verify } from "../../../src/evaluation/verify.ts";
import { replay } from "../replay.ts";
import { firstStudy, followup, schedule } from "./study.ts";

const args = process.argv.slice(2);
const study = args.includes("followup") ? followup : firstStudy;
const at = args.indexOf("--snapshot-root");
const snapshotRoot = at >= 0 ? args[at + 1] : undefined;
const home = mkdtempSync(join(tmpdir(), "energy-audit-"));
const world = openEvaluator(home);
try {
	const { arc } = study;
	const { attempts, counts } = verify(world, arc, { snapshotRoot });
	const verdicts = new Map(attempts.map((a) => [a.id, a]));
	const rows = schedule(study).map(({ id, universe }) => {
		const v = verdicts.get(id);
		assert.ok(v, "Missing attempt " + id);
		assert.notEqual(v.state, "red", id + ": " + v.reasons.map((r) => r.detail).join("; "));
		assert.equal(v.contaminated, false, id);
		assert.ok(v.usageKnown && v.derived, id);
		replay(world, id, arc);
		const summary = ask(world, arc, "evaluationRun", { id, view: "summary" }).value as { points: number };
		return { id, design: universe, points: summary.points, ...v.derived, state: v.state, reasons: v.reasons.map((r) => r.code).join(", ") };
	});
	console.table(rows);
	for (const design of study.designs) {
		const group = rows.filter((r) => r.design === design);
		const sum = (key: "points" | "inputTokens" | "outputTokens" | "costUsd" | "requests") => group.reduce((n, r) => n + (r[key] ?? 0), 0);
		console.log(design, { points: sum("points"), input: sum("inputTokens"), output: sum("outputTokens"), usd: sum("costUsd"), requests: sum("requests") });
	}
	console.log("verify", counts);
} finally {
	closeWorld(world);
	rmSync(home, { recursive: true, force: true });
}
