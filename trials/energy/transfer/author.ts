import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { MemoryStorage, ProviderDoc } from "@earendil-works/pi-durable";
import { readHomeFile, sync } from "../../../src/core/sync.ts";
import { closeWorld, openWorld, REPO_ROOT } from "../../../src/core/world.ts";
import { createSpikeModels, REAL_AGENT, releaseModelConnections } from "../../../src/model.ts";
import { openArc } from "../../../src/harness/open.ts";
import { evaluationTrace as energyTrace } from "../../../src/evaluation/trace.ts";

const engine = readFileSync(join(homedir(), "code/arc-projects/energy-portfolio/quant/book.py"), "utf8");
const brief = `Act as Arc Author. Read arcAuthor's authoring guidance and inspect draftUniverse's contract. Design an Arc universe for an analyst asking unforeseen questions about this synthetic energy portfolio. Optimize accurate answers and low cumulative input tokens. Consumers have codemode and can store, filter and calculate on results. They initially see the keys and first line of each meaning.
Return only valid draftUniverse argument JSON, no fences. Use name "portfolio", subjects {"energyPortfolioDesk":"your short guide"}, and views. Use only code views. Each source must be a single pure Python def with optional JSON arguments, no imports or I/O. A supplied function book(scope='All traders', energy_move=0, fx_move=0, vol_move=0) is available to every view and returns the original evaluate result dictionary directly. Call it instead of implementing the engine. All views get this same adapter. No backing field. The desks are Natural Gas Desk, Power/Electricity, Oil. Exact trader names can also be used. No hardcoded portfolio facts. Keep the entire proposal under 1800 tokens.
Here is the original engine:\n${engine}\n`;
const read = (name: string) => readFileSync(new URL(name, import.meta.url), "utf8");
const designs = process.argv[2] === "revise" ? {
	revised: read("feedback.md") + "\nOriginal selective draft:\n" + read("selective.json"),
} : {
	broad: "Design one broad key that returns the complete engine result for arbitrary inputs. Let the consumer handle selection and calculations.",
	selective: "Design selective access that lets the consumer retrieve just relevant slices of engine output. Choose your own interface and keys. Preserve coverage.",
};
try {
	for (const [id, instruction] of Object.entries(designs)) {
		const archive = join(REPO_ROOT,"data",id+"-author.json");
		const proposal = new URL(id+".json",import.meta.url);
		if (existsSync(archive) || existsSync(proposal)) throw new Error("Existing author output: " + id);
		const dataDir = mkdtempSync(join(tmpdir(), "transfer-author-"));
		const world = openWorld({ dataDir });
		world.variants = false;
		try {
			const file = readHomeFile(join(REPO_ROOT, "home.json"));
			sync(world, { populations: {authors:file.populations!.authors}, backings:{authors:file.backings!.authors},
				keys:{authoring:file.keys!.authoring,draftUniverse:file.keys!.draftUniverse} });
			const { extension, trace, responses } = energyTrace();
			const opened = await openArc({world, storage:new MemoryStorage(), models:createSpikeModels(), agent:REAL_AGENT,
				observer:extension, hold:["arcAuthor"]});
			try {
				const conversation = (await opened.harness.snapshot(ProviderDoc, opened.root.id, context))!.sessionId;
				const settled = await (await opened.root.submit({type:"input",content:brief+instruction},context)).wait(context);
				const last = (await opened.root.context(context)).messages.at(-1);
				const answer = last?.role === "assistant" ? last.content.flatMap(c => c.type === "text" ? [c.text] : []).join("") : "";
				writeFileSync(archive, JSON.stringify({conversation,responses,trace,answer}),{flag:"wx",mode:0o600});
				console.log(id,settled.status,answer.length);
				if (settled.status !== "done") throw new Error("Author failed");
				writeFileSync(proposal, JSON.stringify(JSON.parse(answer),null,2)+"\n",{flag:"wx"});
			} finally { await opened.close(); }
		} finally { closeWorld(world); rmSync(dataDir,{recursive:true,force:true}); }
	}
} finally { releaseModelConnections(); }
