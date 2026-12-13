import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { readHomeFile, sync } from "../../src/core/sync.ts";
import { closeWorld, openWorld, REPO_ROOT } from "../../src/core/world.ts";
import { ask } from "../../src/core/ask.ts";
import { openDraft } from "../../src/draft-world.ts";

const args = JSON.parse(readFileSync(new URL("desk.json", import.meta.url), "utf8"));
const location = join(homedir(), "code/arc-projects/energy-portfolio");
const draft = openDraft(args, { energyRoot: { location } }, { variants: false });
const dataDir = mkdtempSync(join(tmpdir(), "energy-evaluation-"));
const evaluator = openWorld({ dataDir });
const subject = "energyPortfolioDesk";
try {
	const file = readHomeFile(join(REPO_ROOT, "home.json"));
	sync(evaluator, { ...file, populations: { evaluations: file.populations!.evaluations } });
	const definition = ask(evaluator, "energyRisk", "evaluation");
	assert.equal(definition.status, "ok", definition.receipt.error);
	for (const [path, hash] of Object.entries((definition.value as any).snapshot)) {
		assert.equal(createHash("sha256").update(readFileSync(join(location, path))).digest("hex"), hash, path);
	}
	assert.equal(ask(draft.world, "energyRisk", "score").status, "unknown-arc");
	for (const key of draft.world.home.get(subject)!.keys) {
		const answer = ask(draft.world, subject, key);
		assert.equal(answer.status, "ok", answer.receipt.error ?? key);
	}
	const limits = ask(draft.world, subject, "energyLimitEvidence", { scope: "Oliver Reed" });
	const { energy_traders, traders } = (limits.value as any).result;
	assert.equal(energy_traders[0].gross_energy - energy_traders[0].limit, 2511700);
	assert.equal(traders[0].gross_delta - traders[0].limit, 4855800);
	const stress = ask(draft.world, subject, "energyBook", { energy_move: -7, fx_move: 3, vol_move: 2 });
	assert.equal(stress.status, "ok", stress.receipt.error);
	const book = (stress.value as any).result;
	assert.equal(book.positions.length, 24);
	assert.equal(book.stress_pnl.toFixed(2), "-839134.39");
	const worst = book.positions.sort((a: any, b: any) => a.stress_pnl - b.stress_pnl)[0];
	assert.equal(worst.id, "EN-005");
	assert.equal(worst.stress_pnl.toFixed(2), "-599437.85");
	assert.equal(ask(draft.world, subject, "energyBook", { energy_move: 51 }).status, "error");
	const breaches: Record<string, number> = {};
	for (const trader of book.traders) {
		if (trader.gross_delta > trader.limit) breaches[trader.label] = trader.gross_delta - trader.limit;
	}
	const grade = ask(evaluator, "energyRisk", "score", {
		question: "jointShock",
		answer: { stressPnl: book.stress_pnl, worstId: worst.id, contribution: worst.stress_pnl,
			breaches, mtm: worst.mtm_usd, energyDelta: worst.energy_delta },
	});
	assert.equal(grade.status, "ok", grade.receipt.error);
	assert.equal((grade.value as any).revision, (definition.value as any).revision);
	assert.equal((grade.value as any).status, "correct", JSON.stringify(grade.value));
	console.log(grade.value);
	console.log("Verified the snapshot, both limit scopes, joint stress, worst position and shock rejection.");
} finally {
	closeWorld(evaluator);
	rmSync(dataDir, { recursive: true, force: true });
	draft.close();
}
