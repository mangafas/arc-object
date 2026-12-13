/** A dedicated home omits unrelated conversations, authoring data and providers. */
import { readHomeFile } from "../../src/core/sync.ts";
import { join } from "node:path";
import { REPO_ROOT } from "../../src/core/world.ts";

const file = readHomeFile(join(REPO_ROOT, "home.json"));
const { step4, local, studies, evaluations } = file.populations!;
const populations = { step4, local, studies, evaluations };
const selected = Object.values(populations);
const keys = Object.fromEntries(selected.flatMap(p => p.keys).map(id => [id, file.keys![id]]));
const ids = new Set([...selected.map(p => p.backing), ...Object.values(keys).map(key => key.backing!)]);
const backings = Object.fromEntries(Array.from(ids, id => [id, file.backings![id]]));
console.log(JSON.stringify({ backings, keys, populations }, null, 2));
