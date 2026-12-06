/**
 * Open the context object: a Pi Durable harness with the arc extension and
 * codemode. The model is offered one tool, `codemode`, and reaches the arc
 * tools from inside its script, so only what the script returns lands in the
 * window. `codemode: false` offers the arc tools directly instead.
 */
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import type { Models } from "@earendil-works/pi-ai";
import { CodemodeSandbox } from "@earendil-works/pi-codemode";
import { type AgentChange, type Conversation, createRegistry, defineExtension, Harness, type HarnessOptions, type Registry, section, type Storage } from "@earendil-works/pi-durable";
import { createCodemodeExtension } from "@earendil-works/pi-durable/codemode";
import type { World } from "../core/world.ts";
import { conversationCreated, createArcExtension } from "./extension.ts";
import { Jobs } from "./jobs.ts";
import { type HandleForm, WorkingSet, type WorkingSetDoc } from "./working-set.ts";

export const GUIDE = [
	"You work with arcs. An arc is an id plus the keys it lists.",
	"Asking an arc for one of its keys gives a representation: the output of running that key's code on the arc.",
	"A key is itself an arc. Ask a key for `source` to get its code, or for `markdown` to get its meaning.",
	"The arcs you hold are in <working_set>; arcs you hold later arrive in arc_hold's result. To find arcs, ask the `home` arc for `find`.",
].join("\n");

const CODEMODE_GUIDE = "Use the codemode tool: write one script that calls the arc tools, computes what you need, and returns only what you need to read.";

export interface OpenOptions {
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
	doc?: WorkingSetDoc;
	harness?: Partial<HarnessOptions>;
}

export interface Opened {
	harness: Harness;
	root: Conversation;
	registry: Registry;
	jobs: Jobs;
	close(): Promise<void>;
}

const context = BACKGROUND_CONTEXT;

export function buildRegistry(options: Pick<OpenOptions, "world" | "handleForm" | "codemode" | "doc">): { registry: Registry; jobs: Jobs; sandbox?: CodemodeSandbox } {
	const registry = createRegistry();
	const codemode = options.codemode ?? true;
	registry.install(defineExtension({ name: "arc-guide", sections: [section("arcs", () => (codemode ? `${GUIDE}\n${CODEMODE_GUIDE}` : GUIDE))] }));
	const jobs = new Jobs();
	registry.install(createArcExtension({ world: options.world, handleForm: options.handleForm, doc: options.doc, jobs }));
	if (!codemode) return { registry, jobs };
	const sandbox = new CodemodeSandbox({ memoryLimitBytes: 256 * 1024 * 1024 });
	registry.install(createCodemodeExtension({ sandbox, models: false }));
	return { registry, jobs, sandbox };
}

/** With codemode, the model is offered only the codemode tool; the arc tools stay enabled so scripts can call them. */
export function modelTools(registry: Registry, codemode: boolean): AgentChange {
	if (!codemode) return {};
	const tool = registry.snapshot().tools().find(({ tool }) => tool.name === "codemode")!.tool;
	return { modelTools: [tool] };
}

export async function openArc(options: OpenOptions): Promise<Opened> {
	const codemode = options.codemode ?? true;
	const { registry, jobs, sandbox } = buildRegistry(options);
	const doc = options.doc ?? WorkingSet;
	const created = conversationCreated(options.world);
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
	const hold = (options.hold ?? []).filter((id) => options.world.home.has(id));
	const root = await harness.root(context, {
		agent: { ...options.agent, ...modelTools(registry, codemode) },
		init: async (tx, conversationId) => {
			if (hold.length) (await tx.doc(doc, conversationId)).ids.push(...hold);
		},
	});
	return {
		harness,
		root,
		registry,
		jobs,
		close: async () => {
			await jobs.cancelAll();
			await harness.close(context);
			await sandbox?.close();
		},
	};
}
