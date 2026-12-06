/** Faux-provider helpers shared by the harness tests. */
import { type AssistantMessage, createModels, fauxAssistantMessage, fauxProvider, type fauxToolCall, type Message } from "@earendil-works/pi-ai";


export function fauxModels() {
	const faux = fauxProvider();
	const models = createModels();
	models.setProvider(faux.provider);
	const model = faux.getModel();
	const requests: Message[][] = [];
	/** A scripted reply that also records the request it answers. */
	const reply = (make: AssistantMessage | ((messages: Message[]) => AssistantMessage)) => (ctx: { messages: Message[] }) => {
		const messages = structuredClone(ctx.messages);
		requests.push(messages);
		return typeof make === "function" ? make(messages) : make;
	};
	return { faux, models, agent: { model: { provider: model.provider, modelId: model.id } }, requests, reply };
}

export const calls = (...c: ReturnType<typeof fauxToolCall>[]) => fauxAssistantMessage(c, { stopReason: "toolUse" });
export const textOf = (m: Message): string =>
	typeof m.content === "string" ? m.content : (m.content as { type: string; text?: string }[]).flatMap((c) => (c.type === "text" ? [c.text ?? ""] : [])).join("");
export const sectionsOf = (messages: Message[]): Record<string, string> =>
	Object.assign({}, ...messages.filter((m) => m.role === "system").map((m) => (m as { sections?: Record<string, string> }).sections ?? {}));
