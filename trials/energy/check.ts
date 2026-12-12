import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ask } from "../../src/core/ask.ts";
import { openDraft } from "../../src/draft-world.ts";

const args = JSON.parse(readFileSync(new URL("desk.json", import.meta.url), "utf8"));
const draft = openDraft(args, { energyRoot: { location: "~/code/arc-projects/energy-portfolio" } });
const subject = "energyPortfolioDesk";
try {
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
	console.log("Verified the snapshot, both limit scopes, joint stress, worst position and shock rejection.");
} finally {
	draft.close();
}
