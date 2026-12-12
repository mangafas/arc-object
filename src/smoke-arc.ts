/** One real conversation on the context object: Sol, codemode, H3, the real home. */
import { readFileSync } from "node:fs";
import { openDraft } from "./draft-world.ts";
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { MemoryStorage, ProviderDoc } from "@earendil-works/pi-durable";
import { ask } from "./core/ask.ts";
import { closeWorld, openWorld } from "./core/world.ts";
import { openArc } from "./harness/open.ts";
import { createSpikeModels, REAL_AGENT, releaseModelConnections } from "./model.ts";

const context = BACKGROUND_CONTEXT;
const draft = process.env.ARC_DRAFT;
const trial = draft ? openDraft(JSON.parse(readFileSync(draft, "utf8")), JSON.parse(process.env.ARC_BACKINGS ?? "{}")) : undefined;
const world = trial?.world ?? openWorld();
const hold = process.argv.slice(2);
const opened = await openArc({ world, storage: new MemoryStorage(), models: createSpikeModels(), agent: { ...REAL_AGENT, thinkingLevel: "low" }, hold });
try {
	const question = process.env.ARC_QUESTION ?? `Which held session has more events in total, and which provider made it? Reply as: <id> <provider>`;
	const started = Date.now();
	const settled = await (await opened.root.submit({ type: "input", content: question }, context)).wait(context);
	const view = await opened.root.context(context);
	const last = view.messages.at(-1) as { content?: { type: string; text?: string }[] };
	const conversation = (await opened.harness.snapshot(ProviderDoc, opened.root.id, context))!.sessionId;
	const asked = ask(world, conversation, "asked").value as string[];
	console.log(JSON.stringify({
		status: settled.status,
		answer: last.content?.flatMap((c) => (c.type === "text" ? [c.text] : [])).join(""),
		conversation,
		asked: asked.map((id) => { const r = world.receipts.get(id)!; return `${r.arc} ${r.key} ${r.status}`; }),
		toolCalls: view.messages.filter((m) => m.role === "toolResult").length,
		seconds: (Date.now() - started) / 1000,
	}, null, 2));
} finally {
	await opened.close();
	if (trial) trial.close();
	else closeWorld(world);
	releaseModelConnections();
}
