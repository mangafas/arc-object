/** Select just this population from the ordinary declarations for a clean desk. */
import { readHomeFile } from "../../src/core/sync.ts";
import { join } from "node:path";
import { REPO_ROOT } from "../../src/core/world.ts";

const file = readHomeFile(join(REPO_ROOT, "home.json"));
const step4 = file.populations!.step4;
const keys = Object.fromEntries(step4.keys.map(id => [id, file.keys![id]]));
const ids = new Set([step4.backing, ...Object.values(keys).map(key => key.backing!)]);
const backings = Object.fromEntries(Array.from(ids, id => [id, file.backings![id]]));
console.log(JSON.stringify({ backings, keys, populations: { step4 } }, null, 2));
