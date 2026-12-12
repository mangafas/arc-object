/**
 * The arc extension on Pi Durable: the context object.
 *
 *  - a `working_set` section, rendered by delta (see working-set.ts)
 *  - arc_hold, arc_drop, arc_ask, arc_wait, plus arc_run in a local desk home.
 *    There is no find tool: finding is `arc_ask` on the `home` arc.
 *  - conversation = session: every conversation is an arc, its id the
 *    conversation's provider session id. Every ask in it leaves a receipt
 *    linked `during` that arc, and the arc lists `asked`.
 *
 * An agent key's ask doesn't block the turn: arc_ask starts a job and returns
 * its id, arc_wait collects it. Jobs live in this process only.
 */
import type { Context } from "@earendil-works/chord/context";
import { type ConversationRecord, defineExtension, defineTool, type Extension, ProviderDoc, section, type ToolExecutionApi, type ToolRegistration, type Tx } from "@earendil-works/pi-durable";
import { arr, int, map, obj, opt, str, unknown } from "@earendil-works/pi-schema";
import { type Answer, ask, isBackground, render } from "../core/ask.ts";
import { keyInfo } from "../core/find.ts";
import type { Args } from "../core/runners.ts";
import { declare, type World } from "../core/world.ts";
import { localEnabled, runLocal } from "./local.ts";
import { type Job, Jobs } from "./jobs.ts";
import { type HandleForm, renderHeld, renderWorkingSet, WorkingSet, type WorkingSetDoc } from "./working-set.ts";

export const TOOL_NAMES = ["arc_hold", "arc_drop", "arc_ask", "arc_wait"] as const;
export const SECTION = "working_set";

export interface ArcExtensionOptions {
	world: World;
	/** Default H3. */
	handleForm?: HandleForm;
	doc?: WorkingSetDoc;
	jobs?: Jobs;
}

const text = (t: string) => [{ type: "text" as const, text: t }];

/** The keys a conversation arc relies on. */
export function declareConversationKeys(world: World): void {
	declare(world, {
		keys: {
			asked: { type: "graph", backing: "links" },
			forkOf: { type: "graph", backing: "links" },
		},
	});
}

/**
 * For `HarnessOptions.conversationCreated`: make the conversation an arc. A
 * fork gets a fresh provider session id from Pi Durable, so it is a new arc,
 * linked `forkOf` the one it came from.
 */
export function conversationCreated(world: World) {
	declareConversationKeys(world);
	return async (tx: Tx, conversation: ConversationRecord): Promise<void> => {
		const id = (await tx.doc(ProviderDoc, conversation.id)).sessionId;
		const parent = conversation.parent ? (await tx.doc(ProviderDoc, conversation.parent.conversationId)).sessionId : undefined;
		world.home.transaction(() => {
			world.home.ensure(id);
			world.home.setKeys(id, parent && world.home.has(parent) ? ["asked", "forkOf"] : ["asked"]);
		});
		if (parent && world.home.has(parent)) world.links.link(id, "forkOf", parent);
	};
}

/** The conversation's arc id, as a tool sees it. */
async function conversationArc(api: Pick<ToolExecutionApi, "conversationId" | "snapshot">, context: Context): Promise<string | undefined> {
	return (await api.snapshot(ProviderDoc, api.conversationId, context))?.sessionId;
}

export function answerText(arc: string, key: string, { status, value, receipt }: Pick<Answer, "status" | "value" | "receipt">): string {
	if (status === "unknown-arc") return `unknown arc: ${arc}`;
	if (status === "unlisted") return `${arc} does not list ${key}`;
	if (status === "error") return `error: ${receipt.error}`;
	return status === "empty" ? `(empty) ${render(value)}` : render(value);
}

function jobRow(job: Job) {
	const base = { job: job.id, arc: job.arc, key: job.key };
	if (!job.answer) return { ...base, status: "running", value: null };
	const { status, value, receipt } = job.answer;
	return { ...base, status, value, receipt: receipt.id, ...(receipt.error ? { error: receipt.error } : {}) };
}

export function createArcExtension(options: ArcExtensionOptions): Extension {
	const { world } = options;
	const form = options.handleForm ?? "H3";
	const doc = options.doc ?? WorkingSet;
	const jobs = options.jobs ?? new Jobs();
	declareConversationKeys(world);

	const hold = defineTool({
		name: "arc_hold",
		description: "Hold arcs: add them to your working set. Returns each new arc with the keys it lists, and what any key you haven't seen yet means.",
		parameters: obj({ ids: arr(str()) }),
		structuredOutputSchema: obj({ held: int(), added: arr(str()), unknown: arr(str()) }),
		replay: "safe",
		execute: async (args, api, context) => {
			const unknownIds = args.ids.filter((id) => !world.home.has(id));
			const { before, added } = await api.commit(async (tx) => {
				const set = await tx.doc(doc, api.conversationId);
				const before = [...set.ids];
				const added: string[] = [];
				for (const id of args.ids) if (!unknownIds.includes(id) && !set.ids.includes(id) && !added.includes(id)) added.push(id);
				set.ids.push(...added);
				return { before, added };
			}, context);
			const held = before.length + added.length;
			const parts = [`holding ${held}`];
			if (added.length) parts.push(renderHeld(world, added, before, form));
			if (unknownIds.length) parts.push(`not arcs: ${unknownIds.join(", ")}`);
			return { output: text(parts.join("\n\n")), structuredOutput: { held, added, unknown: unknownIds } };
		},
	});

	const drop = defineTool({
		name: "arc_drop",
		description: "Drop arcs from your working set.",
		parameters: obj({ ids: arr(str()) }),
		structuredOutputSchema: obj({ held: int(), dropped: arr(str()) }),
		replay: "safe",
		execute: async (args, api, context) => {
			const { held, dropped } = await api.commit(async (tx) => {
				const set = await tx.doc(doc, api.conversationId);
				const dropped = set.ids.filter((id) => args.ids.includes(id));
				set.ids = set.ids.filter((id) => !args.ids.includes(id));
				return { held: set.ids.length, dropped };
			}, context);
			return { output: text(`holding ${held}${dropped.length ? `; dropped ${dropped.join(", ")}` : ""}`), structuredOutput: { held, dropped } };
		},
	});

	const askTool = defineTool({
		name: "arc_ask",
		description:
			"Ask an arc for one of the keys it lists and get the representation. A key is itself an arc: ask it for `source` to get its code, or `markdown` for its meaning. " +
			"Pass `source` to run your own version of a key's code on the same arc. SQLite is scoped to that arc. Python runs with local permissions. " +
			"To find arcs, ask the `home` arc for `find`. " + keyInfo(world, "find").line + " Keys of type `agent` run in the background: asking returns a job id at once; collect it with arc_wait.",
		parameters: obj({ arc: str(), key: str(), args: opt(map(unknown())), source: opt(str()) }),
		structuredOutputSchema: obj({ status: str(), value: unknown(), receipt: opt(str()), error: opt(str()) }),
		replay: "safe",
		execute: async (args, api, context) => {
			const askArgs = (args.args ?? {}) as Args;
			const during = await conversationArc(api, context);
			const askOptions = { source: args.source, askId: `${during ?? api.conversationId}:${api.callId}`, during };
			if (isBackground(world, args.arc, args.key)) {
				const job = jobs.start(world, args.arc, args.key, askArgs, askOptions);
				return { output: text(`started ${job.id}: ${args.arc} ${args.key}. Collect it with arc_wait.`), structuredOutput: { status: "running", value: { job: job.id } } };
			}
			const answer = ask(world, args.arc, args.key, askArgs, askOptions);
			const { status, value, receipt } = answer;
			return {
				output: text(answerText(args.arc, args.key, answer)),
				structuredOutput: { status, value, receipt: receipt.id, ...(receipt.error ? { error: receipt.error } : {}) },
				isError: status === "error",
			};
		},
	});

	const run = defineTool({
		name: "arc_run",
		description: "Only when asked to run, rescore, resume, reconcile or cancel. Uses the scripted local provider. First inspect workbench with localRun. Supply input with action and stable id. See localRun markdown for the contract.",
		parameters: obj({ input: map(unknown()) }),
		structuredOutputSchema: obj({ id: str(), arc: str(), state: str(), result: unknown() }),
		replay: "unsafe",
		execute: async ({ input }) => {
			const result = await runLocal(world, input);
			const { id, arc, state } = result;
			return { output: text(JSON.stringify(result)), structuredOutput: { id, arc, state, result } };
		},
	});

	const wait = defineTool({
		name: "arc_wait",
		description:
			"Wait for background asks started by arc_ask. Pass job ids, or none to wait on every job still running. " +
			"Returns when all are done or after `timeoutSeconds` (default 600); a job not done yet is reported as running and can be waited on again.",
		parameters: obj({ jobs: opt(arr(str())), timeoutSeconds: opt(int({ minimum: 1, maximum: 1800 })) }),
		structuredOutputSchema: obj({ jobs: arr(obj({ job: str(), arc: str(), key: str(), status: str(), value: unknown(), receipt: opt(str()), error: opt(str()) })), unknown: arr(str()) }),
		replay: "safe",
		execute: async (args) => {
			const waited = await jobs.wait(args.jobs, (args.timeoutSeconds ?? 600) * 1000);
			const blocks = waited.jobs.map((job) => `## ${job.id} · ${job.arc} ${job.key}\n${job.answer ? answerText(job.arc, job.key, job.answer) : "(running)"}`);
			if (waited.unknown.length) blocks.push(`not jobs: ${waited.unknown.join(", ")}`);
			return { output: text(blocks.join("\n\n") || "(no jobs)"), structuredOutput: { jobs: waited.jobs.map(jobRow), unknown: waited.unknown } };
		},
	});

	return defineExtension({
		name: "arc",
		tools: [hold, drop, askTool, wait, ...(localEnabled(world) ? [run] : [])] as ToolRegistration[],
		sections: [
			section(SECTION, async (input, context) => {
				// Delta: while the section is in the active transcript, keep it as it is.
				const shown = input.shown[SECTION];
				if (shown !== undefined) return shown;
				const set = await input.read.snapshot(doc, input.conversationId, context);
				return renderWorkingSet(world, set?.ids ?? [], form);
			}),
		],
	});
}
