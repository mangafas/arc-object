/**
 * The working set: the arcs a conversation holds, and how the model sees them.
 *
 * Handle forms:
 *   H1  id only
 *   H2  id and the keys it lists
 *   H3  id, its keys, and a legend with one line per distinct key (the default)
 *
 * Rendering is by delta. The `working_set` section shows the set as it was
 * the last time the section was sent: the first request, or the first one
 * after a compaction. An arc held in between arrives in `arc_hold`'s result,
 * which is already in the transcript, so holding one more arc never re-sends
 * the whole set. The section catches up when a compaction drops it from the
 * active transcript.
 */
import { defineDoc } from "@earendil-works/pi-durable";
import { legendLine } from "../core/find.ts";
import { BUILTIN_KEYS } from "../core/home.ts";
import type { World } from "../core/world.ts";

export const HANDLE_FORMS = ["H1", "H2", "H3"] as const;
export type HandleForm = (typeof HANDLE_FORMS)[number];

/** Forks inherit the working set at the fork point. */
export const WorkingSet = defineDoc<{ ids: string[] }>({
	kind: "arc.working-set",
	version: 1,
	scope: "conversation",
	initial: () => ({ ids: [] }),
	checkpointWhen: () => false,
	history: "rewindable",
	fork: "asOf",
});

/** Render the full set or just the additions, explaining each key once. */
export function renderWorkingSet(world: World, ids: readonly string[], form: HandleForm, before: readonly string[] = []): string {
	if (!ids.length) return "(nothing held)";
	if (form === "H1") return ids.join("\n");
	const arcs = ids.map(id => world.home.get(id) ?? { id, keys: [] });
	const lines = arcs.map(a => `${a.id}: ${a.keys.join(" ") || "(no keys)"}`).join("\n");
	if (form === "H2") return lines;

	const keys = new Set(arcs.flatMap(a => a.keys));
	for (const id of before) {
		if (!keys.size) break;
		for (const key of world.home.get(id)?.keys ?? []) keys.delete(key);
	}
	if (!keys.size) return lines;
	const legend = [...keys].map(key => {
		const type = BUILTIN_KEYS.includes(key) ? "builtin" : world.home.key(key)?.type ?? "unknown";
		return `- ${key} (${type}): ${legendLine(world, key)}`;
	});
	return `${lines}\n\nkeys:\n${legend.join("\n")}`;
}
