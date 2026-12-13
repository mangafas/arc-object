import type { World } from "../core/world.ts";
import { judgeAttempt } from "../evaluation/judgement.ts";

export function localEnabled(world: World) {
	return (
		world.home.get("workbench")?.keys.includes("localRun") ||
		world.home.list({ key: "experiment", limit: 1 }).some((arc) => world.home.get(arc)?.keys.includes("judgement"))
	);
}

/** All three clients enter the same command. Only the caller can supply a real provider grant. */
export async function runLocal(world: World, request: unknown) {
	if (!request || typeof request !== "object") throw new Error("Expected a command");
	const input = request as Record<string, unknown>;
	if (input.action === "review" || input.action === "rescore") return judgeAttempt(world, input);
	const { offlineCommand } = await import("../evaluation/offline.ts");
	return offlineCommand(world, input);
}
