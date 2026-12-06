/**
 * A small world on temp files: a sqlite backing with two sessions, a folder
 * of notes, a code key, a graph key, and an agent key with a fake harness.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Harness } from "../src/core/runners.ts";
import { type HomeFile, sync } from "../src/core/sync.ts";
import { closeWorld, openWorld, type World } from "../src/core/world.ts";

export const A = "session-a";
export const B = "session-b";

export interface Fixture {
	world: World;
	dir: string;
	file: HomeFile;
	close(): void;
}

function write(path: string, text: string): void {
	mkdirSync(join(path, ".."), { recursive: true });
	writeFileSync(path, text);
}

/** Echoes the prompt it was given, so a test can see what the agent key sent. */
export const echoHarness: Harness = ({ prompt }) => ({ command: process.execPath, argv: ["-e", "process.stdout.write(process.argv[1])", prompt] });

export function fixture(): Fixture {
	const dir = mkdtempSync(join(tmpdir(), "arc-object-test-"));
	const traces = join(dir, "traces.sqlite3");
	const db = new DatabaseSync(traces);
	db.exec(`
		create table sessions (id text primary key, provider text);
		create table events (session_id text, kind text, text text);
		create table secrets (value text);
		insert into sessions values ('${A}', 'codex'), ('${B}', 'claude'), ('session-unlisted', 'pi');
		insert into events values
			('${A}', 'message', 'hello'), ('${A}', 'message', 'there'), ('${A}', 'tool_call', 'ls'),
			('${B}', 'message', 'only one'),
			('session-unlisted', 'message', 'unreachable');
		insert into secrets values ('never');
	`);
	db.close();

	const keys = join(dir, "keys");
	const k = (key: string, file: string, source: string, meaning?: string) => {
		write(join(keys, key, file), source);
		if (meaning !== undefined) write(join(keys, key, "meaning.md"), meaning);
	};
	k("during", "source.graph", "out during", "the during key");
	k("asked", "source.graph", "in during", "the asked key");
	k("forkOf", "source.graph", "out forkOf", "the forkOf key");
	for (const core of ["markdown", "receipt", "about", "variantOf"]) {
		k(core, core === "markdown" ? "source.path" : core === "receipt" ? "source.sql" : "source.graph",
			core === "markdown" ? "{arc}/meaning.md" : core === "receipt" ? "select id, arc, key, status, variant, ask_id from receipts" : `out ${core}`,
			`the ${core} key`);
	}
	k("events", "source.sql", "select kind, count(*) as count from events group by 1 order by 1", "Events counted by kind.\nMore detail here.");
	k("provider", "source.sql", "select provider from sessions", "The harness that produced a session.");
	k("textOf", "source.sql", "select text from events where kind = :kind order by rowid", "Text of the events of one kind. Args {kind}.");
	k("note", "source.path", "{arc}.md", "The note written about this arc.");
	k("spread", "source.py", "def spread(values):\n    return {'n': len(values), 'sum': sum(values)}\n", "Statistics for a list of numbers.");
	k("children", "source.graph", "out child", "The arcs under this one.");
	k("parents", "source.graph", "in child", "The arcs this one sits under.");
	k("ask", "source.agent", "harness: echo\n---\nabout {arc}: {args.question}", "Sends an agent with a question.");
	k("nothing", "source.sql", "select provider from sessions", "Declared and listed, but the backing has no such file.");

	write(join(dir, "notes", `${A}.md`), "# session a\nwe compared things");

	const file: HomeFile = {
		backings: {
			traces: { location: "traces.sqlite3", scope: { sessions: "id", events: "session_id" } },
			missing: { location: "missing.sqlite3", scope: { sessions: "id" } },
			notes: { location: "notes" },
			here: { location: "." },
		},
		keys: {
			events: { type: "sqlite", backing: "traces" },
			provider: { type: "sqlite", backing: "traces" },
			textOf: { type: "sqlite", backing: "traces" },
			note: { type: "markdown", backing: "notes" },
			spread: { type: "code" },
			children: { type: "graph", backing: "links" },
			parents: { type: "graph", backing: "links" },
			ask: { type: "agent", backing: "here" },
			nothing: { type: "sqlite", backing: "missing" },
		},
		populations: {
			sessions: { backing: "traces", ids: `select id from sessions where id != 'session-unlisted'`, keys: ["events", "provider", "textOf", "spread", "children", "parents", "ask", "nothing"] },
			notes: { backing: "notes", ids: "*.md", keys: ["note"] },
		},
	};

	const world = openWorld({ dataDir: join(dir, "data"), keysDir: keys, root: dir, harnesses: { echo: echoHarness }, agentTimeoutMs: 10_000 });
	sync(world, file);
	return {
		world,
		dir,
		file,
		close() {
			closeWorld(world);
			rmSync(dir, { recursive: true, force: true });
		},
	};
}
