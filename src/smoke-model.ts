/** One tiny request to GPT-6.1 Sol through the subscription. Proves auth works without interaction. */
import { createSpikeModels, MODEL, releaseModelConnections } from "./model.ts";

const models = createSpikeModels();
const model = models.getModel(MODEL.provider, MODEL.modelId);
if (!model) throw new Error(`model ${MODEL.provider}/${MODEL.modelId} not in pi-ai's catalog`);

const started = Date.now();
const answer = await models.completeSimple(
	model,
	{ messages: [{ role: "user", content: "Reply with exactly: ok", timestamp: Date.now() }] },
	{ reasoning: "low" },
);
const text = answer.content.flatMap((c) => (c.type === "text" ? [c.text] : [])).join("");
console.log(JSON.stringify({ model: `${answer.provider}/${answer.model}`, stopReason: answer.stopReason, text, usage: answer.usage, ms: Date.now() - started }, null, 2));
releaseModelConnections();
if (answer.stopReason === "error") process.exit(1);
