/**
 * One runner per type. These are the only fixed points: everything else,
 * each key included, is an arc.
 *
 * A runner takes a key's source, the id of the arc being asked, args, and the
 * key's backing, and returns the representation. It reaches into wherever the
 * data already lives and only ever reads.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { assertId, type BackingDecl, type Type } from "./home.ts";

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type Args = Record<string, Json>;

export interface Harness {
	(spec: AgentSpec): { command: string; argv: string[] };
}

export interface RunContext {
	dataDir?: string;
	/** The key's backing, its location already absolute. */
	backing?: BackingDecl;
	python: string;
	/** Harnesses an agent key may name. */
	harnesses: Record<string, Harness>;
	/** How long one agent ask may run. */
	agentTimeoutMs: number;
	signal?: AbortSignal;
}

export type Runner = (source: string, arc: string, args: Args, ctx: RunContext) => Json;
export type AsyncRunner = (source: string, arc: string, args: Args, ctx: RunContext) => Promise<Json>;

function needBacking(type: Type, ctx: RunContext): BackingDecl {
	if (!ctx.backing) throw new Error(`a ${type} key needs a backing`);
	return ctx.backing;
}

/**
 * markdown: the source is a path under the backing, `{arc}` standing for the
 * arc's id. The representation is that file's text, empty when there is none.
 */
const markdown: Runner = (source, arc, _args, ctx) => {
	assertId(arc);
	const root = needBacking("markdown", ctx).location;
	const file = join(root, source.trim().replaceAll("{arc}", arc));
	const rel = relative(root, file);
	if (rel.startsWith("..") || isAbsolute(rel)) throw new Error("a markdown key reads under its backing only");
	return existsSync(file) ? readFileSync(file, "utf-8") : "";
};

/**
 * sqlite: the source is one query. It runs in a fresh in-memory db that holds
 * only this arc's rows: for each table in the backing's scope, the rows whose
 * scope column is the arc's id, under the same table name. Nothing else is
 * there, so no query can leave the arc. Args bind by name; `:arc` is the id.
 */
const sqlite: Runner = (source, arc, args, ctx) => {
	const backing = needBacking("sqlite", ctx);
	if (!backing.scope || !Object.keys(backing.scope).length) throw new Error("a sqlite backing needs a scope: which column holds the arc's id in each table");
	if (!existsSync(backing.location)) return [];
	const db = new DatabaseSync(":memory:");
	try {
		db.prepare("attach database ? as src").run(`file:${encodeURI(backing.location).replaceAll("?", "%3f").replaceAll("#", "%23")}?mode=ro`);
		for (const [table, column] of Object.entries(backing.scope)) {
			db.prepare(`create table "${ident(table)}" as select * from src."${ident(table)}" where "${ident(column)}" = ?`).run(arc);
		}
		db.exec("detach database src");
		const stmt = db.prepare(source);
		stmt.setReadBigInts(false);
		return stmt.all(bind(source, arc, args)).map((row) => ({ ...row })) as Json;
	} finally {
		db.close();
	}
};

function ident(name: string): string {
	if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error(`not a table or column name: ${JSON.stringify(name)}`);
	return name;
}

function bind(source: string, arc: string, args: Args): Record<string, string | number | null> {
	const sql = source.replace(/--.*$/gm, "").replace(/'(?:[^']|'')*'/g, "''");
	const params: Record<string, string | number | null> = {};
	for (const [, name] of sql.matchAll(/(?<!:):([A-Za-z_]\w*)/g)) {
		const value = name === "arc" ? arc : args[name];
		if (value === undefined) throw new Error(`sqlite key needs arg \`${name}\``);
		params[`:${name}`] = typeof value === "object" && value !== null ? JSON.stringify(value) : typeof value === "boolean" ? Number(value) : value;
	}
	return params;
}

const BOOTSTRAP = `
import inspect, json, sys
req = json.load(sys.stdin)
ns = {"__name__": "representation_key"}
exec(compile(req["source"], "<representation key>", "exec"), ns)
fns = [v for v in ns.values() if inspect.isfunction(v) and v.__module__ == "representation_key"]
if not fns:
    raise SystemExit("code key defines no function")
fn = fns[-1]
params = inspect.signature(fn).parameters
offered = dict(req["args"]); offered["arc"] = req["arc"]
if any(p.kind is p.VAR_KEYWORD for p in params.values()):
    kwargs = offered
else:
    kwargs = {k: v for k, v in offered.items() if k in params}
sys.stdout.write(json.dumps(fn(**kwargs), sort_keys=True, allow_nan=False))
`;

/** code: the source is Python defining a function; the last one defined is called with args by name, plus `arc` if it takes one. */
const code: Runner = (source, arc, args, ctx) => {
	const run = spawnSync(ctx.python, ["-I", "-c", BOOTSTRAP], {
		cwd: ctx.backing?.location,
		env: ctx.dataDir ? { ...process.env, ARC_DATA_DIR: ctx.dataDir } : process.env,
		input: JSON.stringify({ source, arc, args }),
		encoding: "utf-8",
		timeout: 30_000,
		maxBuffer: 64 * 1024 * 1024,
	});
	if (run.error) throw run.error;
	if (run.status !== 0) {
		const lines = run.stderr.trim().split("\n");
		throw new Error(`code key failed: ${lines[lines.length - 1] || `exit ${run.status}`}`);
	}
	return JSON.parse(run.stdout) as Json;
};

/**
 * graph: the source is one line, `out <kind>` or `in <kind>`. The
 * representation is the arcs linked from this arc, or to it, with that kind.
 * The backing is the links store.
 */
const graph: Runner = (source, arc, _args, ctx) => {
	const { direction, kind } = parseGraphSource(source);
	const backing = needBacking("graph", ctx);
	if (!existsSync(backing.location)) return [];
	const db = new DatabaseSync(backing.location, { readOnly: true });
	try {
		const sql =
			direction === "out"
				? `select "to" as id from links where "from" = ? and kind = ? order by 1`
				: `select "from" as id from links where "to" = ? and kind = ? order by 1`;
		return db.prepare(sql).all(arc, kind).map((r) => r.id as string);
	} finally {
		db.close();
	}
};

export function parseGraphSource(source: string): { direction: "out" | "in"; kind: string } {
	const lines = source.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
	const m = lines.length === 1 ? /^(out|in)\s+([A-Za-z][A-Za-z0-9_]*)$/.exec(lines[0]) : null;
	if (!m) throw new Error("a graph key's source is one line: `out <kind>` or `in <kind>`");
	return { direction: m[1] as "out" | "in", kind: m[2] };
}

/**
 * agent: the source names a harness and holds a prompt; the representation is
 * the agent's final message. It runs read-only, in the backing's folder.
 *
 *     harness: pi
 *     model: openai-codex/…    optional
 *     ---
 *     prompt. {arc} is the arc's id, {args.name} an arg, {args} all args as JSON.
 */
export interface AgentSpec {
	harness: string;
	model?: string;
	prompt: string;
}

/** pi, ephemeral and isolated: no session, extensions, skills, MCP or templates, and read-only tools. */
export const HARNESSES: Record<string, Harness> = {
	pi: ({ model, prompt }) => ({
		command: "pi",
		argv: ["-p", "--no-session", "--no-extensions", "--no-skills", "--no-prompt-templates", "--no-mcp", "--tools", "read,grep,find,ls", ...(model ? ["--model", model] : []), "--", prompt],
	}),
};

export function parseAgentSource(source: string): AgentSpec {
	const split = /^---\s*$/m.exec(source);
	if (!split) throw new Error("agent key has no `---` line between its header and its prompt");
	const header: Record<string, string> = {};
	for (const line of source.slice(0, split.index).split("\n")) {
		const m = /^\s*([A-Za-z]\w*)\s*:\s*(.*?)\s*$/.exec(line);
		if (m) header[m[1]] = m[2];
	}
	if (!header.harness) throw new Error("agent key has no `harness:` line");
	const prompt = source.slice(split.index + split[0].length).trim();
	if (!prompt) throw new Error("agent key has an empty prompt");
	return { harness: header.harness, ...(header.model ? { model: header.model } : {}), prompt };
}

function fill(prompt: string, arc: string, args: Args): string {
	return prompt.replace(/\{(arc|args)(?:\.([A-Za-z_]\w*))?\}/g, (_, root: string, name?: string) => {
		if (root === "arc") return arc;
		if (!name) return JSON.stringify(Object.fromEntries(Object.entries(args).sort(([a], [b]) => (a < b ? -1 : 1))));
		const value = args[name];
		if (value === undefined) throw new Error(`agent key needs arg \`${name}\``);
		return typeof value === "string" ? value : JSON.stringify(value);
	});
}

const agent: AsyncRunner = async (source, arc, args, ctx) => {
	assertId(arc);
	const spec = parseAgentSource(source);
	const harness = ctx.harnesses[spec.harness];
	if (!harness) throw new Error(`agent key names an unknown harness: ${spec.harness}`);
	const cwd = needBacking("agent", ctx).location;
	const run = harness({ ...spec, prompt: fill(spec.prompt, arc, args) });
	const scratch = mkdtempSync(join(tmpdir(), "arc-agent-"));
	try {
		const { status, stdout, stderr } = await new Promise<{ status: number | null; stdout: string; stderr: string }>((done, fail) => {
			const child = spawn(run.command, run.argv, {
				cwd,
				env: { ...process.env, TMPDIR: scratch },
				stdio: ["ignore", "pipe", "pipe"],
				signal: ctx.signal,
				timeout: ctx.agentTimeoutMs,
				killSignal: "SIGTERM",
			});
			let out = "";
			let err = "";
			child.stdout.setEncoding("utf-8").on("data", (d: string) => (out += d));
			child.stderr.setEncoding("utf-8").on("data", (d: string) => (err += d));
			child.on("error", fail);
			child.on("close", (status) => done({ status, stdout: out, stderr: err }));
		});
		if (status !== 0) {
			const lines = stderr.trim().split("\n");
			throw new Error(`agent key failed (${spec.harness}): ${lines[lines.length - 1] || `exit ${status}`}`);
		}
		return stdout.trim();
	} finally {
		rmSync(scratch, { recursive: true, force: true });
	}
};

export const RUNNERS: Record<Exclude<Type, "agent">, Runner> = { markdown, sqlite, code, graph };
export const ASYNC_RUNNERS: Record<"agent", AsyncRunner> = { agent };
