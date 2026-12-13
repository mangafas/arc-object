import type { AssistantMessage, Message } from "@earendil-works/pi-ai";
import { defineExtension, GenerationTask, hook, ToolTask } from "@earendil-works/pi-durable";

// Keep only model-facing text and calls. Pi also attaches private blocks, signatures,
// nested call metadata and structured results that do not belong in this view.
function visible(message: Message) {
	const { role, content } = message;
	const blocks: unknown[] = [];
	if (typeof content === "string") blocks.push(content);
	else for (const part of content) {
		if (part.type === "text") blocks.push(part.text);
		if (part.type === "toolCall") blocks.push({ id: part.id, name: part.name, args: part.arguments });
		if (part.type === "image") blocks.push({ omitted: "image" });
	}
	return {
		role, blocks,
		...(message.role === "system" ? { sections: message.sections, tools: message.toolsAdded, removed: message.toolsRemoved } : {}),
		...(message.role === "toolResult" ? { id: message.toolCallId, name: message.toolName, error: message.isError } : {}),
	};
}

// Provider bodies may contain encrypted reasoning and session identifiers. Extract
// only Responses API tool output text, before any transport-specific continuation.
function toolOutputs(payload: unknown) {
	const input = (payload as { input?: unknown })?.input;
	if (!Array.isArray(input)) return null;
	return input.filter(item => item?.type === "function_call_output" || item?.type === "custom_tool_call_output")
		.map(({ call_id, output }) => ({
			id: call_id,
			text: typeof output === "string" ? output : Array.isArray(output)
				? output.filter(part => part.type === "input_text").map(part => part.text).join("") : null,
		}));
}

// Every provider request Pi's hooks can observe, including failed and retried ones.
// A request is opened by beforeRequest; a body rebuilt within it (a transport retry) counts again.
export function evaluationTrace(onRequest: (count: number) => void = () => {}) {
	let requested = 0;
	let bodies = 0;
	const count = () => {
		requested++;
		onRequest(requested);
	};
	const responses: Pick<AssistantMessage, "provider" | "model" | "thinkingLevel" | "usage" | "stopReason" | "errorMessage">[] = [];
	const payloads: { request: number; outputs: ReturnType<typeof toolOutputs> }[] = [];
	const requests: ReturnType<typeof visible>[][] = [];
	const actions: { id: string; parent?: string; name: string; args: unknown; result: unknown; error: boolean }[] = [];
	const extension = defineExtension({
		name: "evaluation-evidence",
		hooks: [
			hook(GenerationTask, {
				beforeRequest({ messages }) {
					requests.push(structuredClone(messages.map(visible)));
					bodies = 0;
					count();
					return undefined;
				},
				beforeProviderRequest({ payload }) {
					if (bodies++) count();
					payloads.push({ request: requests.length - 1, outputs: toolOutputs(payload) });
					return undefined;
				},
				afterResponse({ provider, model, thinkingLevel, usage, stopReason, errorMessage }) {
					responses.push({ provider, model, thinkingLevel, usage, stopReason, errorMessage });
				},
			}),
			hook(ToolTask, {
				afterTool(call, result) {
					actions.push(structuredClone({
						id: call.id, parent: call.parent?.callId, name: call.name, args: call.arguments,
						result: result.structuredOutput ?? result.output, error: result.isError ?? false,
					}));
					return undefined;
				},
			}),
		],
	});
	return { extension, responses, trace: { requests, actions, payloads }, requested: () => requested };
}
