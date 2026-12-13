import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { MemoryStorage, ProviderDoc, type Extension } from "@earendil-works/pi-durable";
import { openDraft } from "../../draft-world.ts";
import { openArc } from "../../harness/open.ts";
import type { HomeFile } from "../../core/sync.ts";
import type { Provider } from "../session.ts";
import type { Attempt } from "../attempt.ts";

export async function arcPi(
	provider: Provider,
	observer: Extension,
	arc: string,
	config: Extract<Attempt["subject"], { driver: "arc-pi" }>["config"],
	source: string,
	backings?: HomeFile["backings"],
) {
	const draft = openDraft(JSON.parse(source), backings, { variants: false });
	const { world } = draft;
	const { hold, handleForm } = config;
	try {
		if (world.home.has(arc) || world.home.has("score") || hold.some((id) => !world.home.has(id)))
			throw new Error("Unexpected answering home");
		const opened = await openArc({
			observer,
			world,
			storage: new MemoryStorage(),
			models: provider.models,
			agent: provider.agent,
			hold,
			handleForm,
		});
		const conversation = (await opened.harness.snapshot(ProviderDoc, opened.root.id, context))!.sessionId;
		return {
			root: opened.root,
			conversation,
			receipts: () =>
				world.links
					.in(conversation, "during")
					.map((id) => world.receipts.get(id)!)
					.sort((a, b) => a.at.localeCompare(b.at)),
			async close() {
				try {
					await opened.close();
				} finally {
					draft.close();
				}
			},
		};
	} catch (error) {
		draft.close();
		throw error;
	}
}
