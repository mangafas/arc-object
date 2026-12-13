/**
 * Open the context object: a Pi Durable harness with the arc extension and
 * codemode. The model is offered one tool, `codemode`, and reaches the arc
 * tools from inside its script, so only what the script returns lands in the
 * window. `codemode: false` offers the arc tools directly instead.
 */
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import type { Models } from "@earendil-works/pi-ai";
import { CodemodeSandbox } from "@earendil-works/pi-codemode";
import { type AgentChange, type Conversation, type Extension, createRegistry, defineExtension, Harness, type HarnessOptions, section, type Storage } from "@earendil-works/pi-durable";
import { createCodemodeExtension } from "@earendil-works/pi-durable/codemode";
import type { World } from "../core/world.ts";
import { conversationCreated, createArcExtension, type Run } from "./extension.ts";
import { Jobs } from "./jobs.ts";
import { type HandleForm, WorkingSet } from "./working-set.ts";

const GUIDE = [
	"You work with arcs. An arc is an id plus the keys it lists.",
	"Asking an arc for one of its keys gives a representation: the output of running that key's code on the arc.",
	"A key is itself an arc. Ask a key for `source` to get its code, or for `markdown` to get its meaning.",
	"The arcs you hold are in <working_set>; arcs you hold later arrive in arc_hold's result. To find arcs, ask the `home` arc for `find`.",
].join("\n");

const CODEMODE_GUIDE = "Use the codemode tool: write one script that calls the arc tools, computes what you need, and returns only what you need to read.";

export interface OpenOptions {
	/** What `arc_run` runs, if anything. Supplied by a layer above core; never by answering sessions. */
	run?: Run;
	observer?: Extension;
	world: World;
	storage: Storage;
	models: Models;
	/** The conversation's agent: model and thinking level. */
	agent: AgentChange;
	/** Default H3. */
	handleForm?: HandleForm;
	/** Default true. */
	codemode?: boolean;
	/** Arcs held when the root conversation starts. */
	hold?: string[];
	harness?: Partial<HarnessOptions>;
}

export interface Opened {
	harness: Harness;
	root: Conversation;
	close(): Promise<void>;
}

const context = BACKGROUND_CONTEXT;

export async function openArc(options: OpenOptions): Promise<Opened> {
	const { world, handleForm, run, codemode = true } = options;
	const registry = createRegistry();
	const jobs = new Jobs();
	const guide = codemode ? `${GUIDE}\n${CODEMODE_GUIDE}` : GUIDE;
	registry.install(defineExtension({ name: "arc-guide", sections: [section("arcs", () => guide)] }));
	registry.install(createArcExtension({ world, handleForm, run, jobs }));
	const sandbox = codemode ? new CodemodeSandbox({ memoryLimitBytes: 256 * 1024 * 1024 }) : undefined;
	if (sandbox) registry.install(createCodemodeExtension({ sandbox, models: false }));
	if (options.observer) registry.install(options.observer);

	const created = conversationCreated(world);
	const harness = await Harness.open(
		options.storage,
		{
			models: options.models,
			registry,
			...options.harness,
			conversationCreated: async (tx, conversation) => {
				await created(tx, conversation);
				await options.harness?.conversationCreated?.(tx, conversation);
			},
		},
		context,
	);
	const hold = (options.hold ?? []).filter((id) => world.home.has(id));
	// Arc tools stay callable inside scripts. Only codemode is offered to the model.
	const agent = { ...options.agent };
	if (codemode) agent.modelTools = [registry.snapshot().tools().find(({ tool }) => tool.name === "codemode")!.tool];
	const root = await harness.root(context, {
		agent,
		init: async (tx, conversationId) => {
			if (hold.length) (await tx.doc(WorkingSet, conversationId)).ids.push(...hold);
		},
	});
	return {
		harness,
		root,
		close: async () => {
			await jobs.cancelAll();
			await harness.close(context);
			await sandbox?.close();
		},
	};
}
