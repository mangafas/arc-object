import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { openDraft } from "../src/draft-world.ts";
import { ask } from "../src/core/ask.ts";
import { readHomeFile, sync } from "../src/core/sync.ts";
import { closeWorld, openWorld, REPO_ROOT } from "../src/core/world.ts";

test("a draft from arcAuthor loads in a fresh home and survives a change in population", (t) => {
	const draft = openDraft({
		name: "parts", subjects: { bolt: "Sold by the dozen." },
		views: { pieces: { type: "code", meaning: "Pieces in a shipment.", source: "def pieces(boxes): return boxes * 12" } },
	});
	t.after(draft.close);
	const { world, home } = draft;
	assert.equal(ask(world, "bolt", "partsGuide").value, "Sold by the dozen.\n");
	const path = join(world.root, "universes/parts/bolt.md");
	writeFileSync(path, "Discontinued");
	assert.equal(ask(world, "bolt", "partsGuide").value, "Discontinued");
	rmSync(path);
	sync(world, home);
	assert.equal(ask(world, "bolt", "partsGuide").status, "empty");
	assert.equal(ask(world, "bolt", "pieces", { boxes: 3 }).value, 36);
	assert.equal(ask(world, "bolt", "draftUniverse", {}, { source: "def f(): return 1" }).status, "unlisted");
});

test("drafts reject paths outside the subject folder", () => {
	assert.throws(() => openDraft({ name: "bad", subjects: { "../escape": "x" } }), /portable name/);
});

test("arcObject exposes live core files", (t) => {
	const dataDir = mkdtempSync(join(tmpdir(), "arc-repo-"));
	t.after(() => rmSync(dataDir, { recursive: true, force: true }));
	const world = openWorld({ dataDir });
	try {
		const file = readHomeFile(join(REPO_ROOT, "home.json"));
		sync(world, { ...file, populations: { repo: file.populations!.repo } });
		for (const name of ["ask", "sync", "runners"]) {
			const key = name === "runners" ? "runnerLogic" : name + "Logic";
			assert.equal(ask(world, "arcObject", key).value, readFileSync(join(REPO_ROOT, "src/core", name + ".ts"), "utf8"));
		}
	} finally {
		closeWorld(world);
	}
});

test("a reviewed draft cannot sync into a desk selected via environment", (t) => {
	const dataDir = mkdtempSync(join(tmpdir(), "arc-user-home-"));
	t.after(() => rmSync(dataDir, { recursive: true, force: true }));
	const previous = process.env.ARC_DATA_DIR;
	process.env.ARC_DATA_DIR = dataDir;
	try {
		const draft = openDraft({ name: "fresh", subjects: { testSubject: "Only in the draft." } });
		t.after(draft.close);
		assert.equal(draft.world.dataDir, join(draft.world.root, "data"));
	} finally {
		if (previous === undefined) delete process.env.ARC_DATA_DIR;
		else process.env.ARC_DATA_DIR = previous;
	}
});
