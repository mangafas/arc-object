import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import type { HomeFile } from "../core/sync.ts";
import type { OpenOptions } from "../harness/open.ts";
import type { Attempt } from "./attempt.ts";
import { arcPi } from "./drivers/arc-pi.ts";
import { bareModel } from "./drivers/model.ts";
import { evaluationTrace } from "./trace.ts";

export type Provider = Pick<OpenOptions, "models" | "agent"> & { maxRetries?: number };
export type Session = Pick<Attempt, "id" | "evaluation" | "slot" | "revision" | "subject">;

export async function runSession(
	provider: Provider,
	session: Session,
	prompt: string,
	source: string,
	backings?: HomeFile["backings"],
	onRequest?: (count: number) => void,
): Promise<Attempt> {
	const { extension, trace, responses, requested } = evaluationTrace(onRequest);
	const started = Date.now();
	const { subject } = session;
	const given: Attempt["given"] = {
		prompt,
		opening: [],
		...(subject.driver === "model" ? subject.config : { hold: subject.config.hold }),
	};
	const attempt: Attempt = {
		...session,
		given,
		responses,
		requests: 0,
		trace,
		answer: { raw: null },
		started: new Date(started).toISOString(),
		elapsedMs: null,
		state: "failed",
		error: null,
	};
	try {
		const opened =
			subject.driver === "model"
				? await bareModel(provider, extension)
				: await arcPi(provider, extension, session.evaluation, subject.config, source, backings);
		try {
			const content = given.inline ? given.inline + "\n" + prompt : prompt;
			const settled = await (await opened.root.submit({ type: "input", content }, context)).wait(context);
			const last = (await opened.root.context(context)).messages.at(-1);
			if (last?.role === "assistant")
				attempt.answer.raw = last.content.flatMap((c) => (c.type === "text" ? [c.text] : [])).join("");
			if (settled.status !== "done" || last?.role !== "assistant" || last.stopReason !== "stop")
				throw new Error(
					responses.at(-1)?.errorMessage ||
						(last?.role === "assistant" && last.errorMessage) ||
						"Incomplete agent turn",
				);
			try {
				attempt.answer.parsed = JSON.parse(attempt.answer.raw!);
			} catch {
				throw new Error("Invalid JSON answer");
			}
			attempt.state = "completed";
		} finally {
			attempt.asks = opened.receipts();
			if ("conversation" in opened) attempt.conversation = opened.conversation;
			await opened.close();
		}
	} catch (error) {
		attempt.state = "failed";
		attempt.error = error instanceof Error ? error.message : String(error);
	}
	given.opening = trace.requests[0] ?? [];
	attempt.requests = requested();
	attempt.elapsedMs = Date.now() - started;
	return attempt;
}
