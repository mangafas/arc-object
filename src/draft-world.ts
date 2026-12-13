/** Try reviewed draftUniverse arguments without syncing the user's home.
 * Temporary storage isolates the home only. Code keys still run as the user.
 */
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ask } from "./core/ask.ts";
import type { Args } from "./core/runners.ts";
import { readHomeFile, sync, type HomeFile } from "./core/sync.ts";
import { closeWorld, openWorld, REPO_ROOT } from "./core/world.ts";

export function openDraft(args: Args, backings: HomeFile["backings"] = {}, options: { variants?: boolean } = {}) {
	const root = mkdtempSync(join(tmpdir(), "arc-draft-"));
	const keysDir = join(root, "keys");
	const clean = () => rmSync(root, { recursive: true, force: true });
	try {
		const author = openWorld({ dataDir: join(root, "author"), keysDir: join(REPO_ROOT, "keys") });
		let bundle;
		try {
			const file = readHomeFile(join(REPO_ROOT, "home.json"));
			sync(author, { ...file, populations: { authors: file.populations!.authors } });
			const draft = ask(author, "arcAuthor", "draftUniverse", args);
			if (draft.status !== "ok") throw new Error(draft.receipt.error ?? draft.status);
			bundle = draft.value as unknown as { home: HomeFile; files: Record<string, string> };
		} finally {
			closeWorld(author);
		}
		cpSync(join(REPO_ROOT, "keys"), keysDir, { recursive: true });
		for (const [path, value] of Object.entries(bundle.files)) {
			const file = join(root, path);
			mkdirSync(dirname(file), { recursive: true });
			writeFileSync(file, value, { flag: "wx" });
		}
		const world = openWorld({ root, keysDir, dataDir: join(root, "data") });
		try {
			for (const id of [...Object.keys(backings), ...Object.keys(bundle.home.backings!), ...Object.keys(bundle.home.keys!)]) {
				if (world.home.get(id)) throw new Error(`reserved id: ${id}`);
			}
			const home = { ...bundle.home, backings: { ...backings, ...bundle.home.backings } };
			world.variants = options.variants;
			sync(world, home);
			return { world, home, close() { closeWorld(world); clean(); } };
		} catch (error) {
			closeWorld(world);
			throw error;
		}
	} catch (error) {
		clean();
		throw error;
	}
}
