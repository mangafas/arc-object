import type { World } from "../core/world.ts";
import { command } from "../runs/command.ts";

export function localEnabled(world: World) {
	return world.home.get("workbench")?.keys.includes("localRun") &&
		["localRun", "experiment", "observation"].every(key => world.home.key(key)?.type === "code");
}

/** The only write path shared by the CLI, browser and codemode. Replays also repair a missing listing. */
export async function runLocal(world: World, input: unknown) {
	if (!localEnabled(world)) throw new Error("This home has no local workbench");
	const result = await command(world.dataDir, input);
	const arc = "trial." + result.id;
	world.home.transaction(() => {
		world.home.ensure(arc);
		const keys = new Set(world.home.get(arc)!.keys);
		keys.add("localRun");
		if (result.kind === "local") {
			keys.add("experiment");
			keys.add("observation");
		}
		world.home.setKeys(arc, [...keys]);
	});
	return { ...result, arc };
}
