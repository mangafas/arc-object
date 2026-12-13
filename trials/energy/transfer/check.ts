import assert from "node:assert/strict";
import { ask } from "../../../src/core/ask.ts";
import { openDraft } from "../../../src/draft-world.ts";
import { universe, type Design } from "./study.ts";

function inspect(design: Design) {
	const draft = openDraft(JSON.parse(universe(design)), {}, {variants:false});
	try {
		assert.equal(ask(draft.world, "energyTransfer", "questions").status, "unknown-arc");
		assert.equal(ask(draft.world, "energyTransfer2", "questions").status, "unknown-arc");
		const get = (key: string, args = {}) => {
			const r = ask(draft.world, "energyPortfolioDesk", key, {energy_move:1, ...args});
			assert.equal(r.status, "ok", r.receipt.error);
			return r.value as any;
		};
		if (design === "broad") return get("portfolioResult");
		const book = design === "revised" ? get("portfolioRead",{fields:"*"}).rows[0] : get("portfolioTotals");
		for (const table of ["positions","traders","markets","maturities","assets"]) {
			book[table] = design === "revised" ? get("portfolioRead", {table,fields:"*"}).rows : get("portfolioRows",{table}).rows;
		}
		return book;
	} finally { draft.close(); }
}
assert.deepEqual(inspect("selective"), inspect("broad"));
assert.deepEqual(inspect("revised"), inspect("selective"));
console.log("All three designs expose identical engine fields and rows.");
