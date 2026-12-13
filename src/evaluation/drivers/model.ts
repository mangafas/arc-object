import { BACKGROUND_CONTEXT as context } from "@earendil-works/chord/context";
import { createRegistry, Harness, MemoryStorage, type Extension } from "@earendil-works/pi-durable";
import type { Provider } from "../session.ts";

// No Arc world, guide, working set, codemode or model tools.
export async function bareModel({ models, agent, maxRetries }: Provider, observer: Extension) {
	const registry = createRegistry();
	registry.install(observer);
	const harness = await Harness.open(
		new MemoryStorage(),
		{ models, registry, settings: maxRetries === undefined ? undefined : { retry: { maxRetries } } },
		context,
	);
	try {
		const root = await harness.root(context, { agent: { ...agent, modelTools: [] } });
		return { root, close: () => harness.close(context), receipts: () => [] };
	} catch (error) {
		await harness.close(context);
		throw error;
	}
}
