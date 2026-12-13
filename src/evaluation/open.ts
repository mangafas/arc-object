import { existsSync } from "node:fs";
import { migrateJudgements } from "./judgement.ts";
import { join } from "node:path";
import { readHomeFile, sync } from "../core/sync.ts";
import { closeWorld, openWorld, REPO_ROOT } from "../core/world.ts";

/** Use a dedicated evaluator home. Only the answering draft is visible to the consumer. */
export function openEvaluator(dataDir: string, root = REPO_ROOT) {
	const world = openWorld({ root, dataDir, keysDir: join(REPO_ROOT, "keys") });
	world.variants = false;
	try {
		const file = readHomeFile(join(REPO_ROOT, "home.json"));
		const population = file.populations!.evaluations;
		const keys = Object.fromEntries(population.keys.map((key) => [key, file.keys![key]]));
		const ids = new Set([population.backing, ...Object.values(keys).map((k) => k.backing!)]);
		const backings = Object.fromEntries([...ids].map((id) => [id, file.backings![id]]));
		if (!existsSync(join(root, "src/desk"))) backings.deskSources = { location: join(REPO_ROOT, "src") };
		sync(world, { populations: { evaluations: population }, keys, backings });
		migrateJudgements(world);
		return world;
	} catch (error) {
		closeWorld(world);
		throw error;
	}
}
