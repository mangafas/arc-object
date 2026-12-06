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
import { FIND, SOURCE } from "../core/home.ts";
import type { World } from "../core/world.ts";

export const HANDLE_FORMS = ["H1", "H2", "H3"] as const;
export type HandleForm = (typeof HANDLE_FORMS)[number];

export type ForkMode = "initial" | "current" | "asOf";

/** The working set document. Rewindable, so a fork can start with the set as it was at the fork point. */
export function defineWorkingSet(fork: ForkMode = "asOf") {
	return defineDoc<{ ids: string[] }>({
		kind: "arc.working-set",
		version: 1,
		scope: "conversation",
		initial: () => ({ ids: [] }),
		checkpointWhen: () => false,
		history: "rewindable",
		fork,
	});
}

export type WorkingSetDoc = ReturnType<typeof defineWorkingSet>;
export const WorkingSet = defineWorkingSet();

const BUILTIN_LINES: Record<string, string> = {
	[SOURCE]: "The code of this key, as text.",
	[FIND]: "Find arcs: args {key} for arcs listing a key, {query} by id or by meaning, {about: arc} for receipts about an arc.",
};

function typeOf(world: World, key: string): string {
	return key in BUILTIN_LINES ? "builtin" : (world.home.key(key)?.type ?? "unknown");
}

function line(world: World, key: string): string {
	return `- ${key} (${typeOf(world, key)}): ${BUILTIN_LINES[key] ?? legendLine(world, key)}`;
}

/** Arc lines and, for H3, legend lines for the keys they list that aren't in `explained`. */
export function renderArcs(world: World, ids: readonly string[], form: HandleForm, explained: ReadonlySet<string> = new Set()): { arcs: string; legend: string } {
	const arcs = ids.map((id) => world.home.get(id) ?? { id, keys: [] });
	if (form === "H1") return { arcs: arcs.map((a) => a.id).join("\n"), legend: "" };
	const arcLines = arcs.map((a) => `${a.id}: ${a.keys.join(" ") || "(no keys)"}`).join("\n");
	if (form === "H2") return { arcs: arcLines, legend: "" };
	const keys = [...new Set(arcs.flatMap((a) => a.keys))].filter((k) => !explained.has(k));
	return { arcs: arcLines, legend: keys.map((k) => line(world, k)).join("\n") };
}

/** The whole section. */
export function renderWorkingSet(world: World, ids: readonly string[], form: HandleForm): string {
	if (!ids.length) return "(nothing held)";
	const { arcs, legend } = renderArcs(world, ids, form);
	return legend ? `${arcs}\n\nkeys:\n${legend}` : arcs;
}

/** What `arc_hold` returns for newly held arcs: their lines, and legend lines for keys not yet explained. */
export function renderHeld(world: World, added: readonly string[], before: readonly string[], form: HandleForm): string {
	if (!added.length) return "";
	const explained = new Set(before.flatMap((id) => world.home.get(id)?.keys ?? []));
	const { arcs, legend } = renderArcs(world, added, form, explained);
	return legend ? `${arcs}\n\nkeys:\n${legend}` : arcs;
}
