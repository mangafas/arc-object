import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ask, canonical, fingerprint, type Answer } from "../core/ask.ts";
import { resolveBacking, type World } from "../core/world.ts";
import type { HomeFile } from "../core/sync.ts";
import type { Attempt } from "./attempt.ts";
import { recordGrade } from "./judgement.ts";
import { runSession, type Provider } from "./session.ts";
import { derive, exclusive, limit, read, save, usage, type Caps } from "./save.ts";
import { sealAttempt } from "./verify.ts";

type Slot = Attempt["slot"] & {
	id: string;
	arc: string;
	revision: string;
	universe?: string;
	handleForm?: "H1" | "H2" | "H3";
};
type Grant = Caps & {
	recover?: (slot: Slot) => Pick<Attempt, "answer" | "state" | "error" | "started" | "elapsedMs">;
	again?: string;
	arc: string;
	ids: string[];
	snapshotRoot?: string;
	backings?: HomeFile["backings"];
};
type State = {
	scorer: string;
	id: string;
	arc: string;
	input: Slot;
	state: string;
	pid: number;
	caps: Caps;
	ids: string[];
	events: { event: string; at: string | null }[];
	usage: ReturnType<typeof usage>;
	/** A cache of this attempt's totals, derived from its responses when it was saved. Verification recomputes it. */
	summary?: ReturnType<typeof derive>;
	error: string | null;
	overrun: string | null;
};
export type Decision = "evaluate" | "abandon" | "resume" | "cancel";

export function schedule(world: World, arc: string) {
	const answer = ask(world, arc, "evaluationRun", { view: "schedule" });
	if (answer.status !== "ok" || !Array.isArray(answer.value))
		throw new Error(answer.receipt.error ?? "No configurable schedule");
	return answer.value as unknown as Slot[];
}

export function evaluationCommand(world: World, provider: Provider, grant: Grant) {
	const { arc, snapshotRoot, backings, maxCostUsd, maxInputTokens, maxSessions } = grant;
	const caps: Caps = Object.fromEntries(
		Object.entries({ maxCostUsd, maxInputTokens, maxSessions }).filter(([, v]) => v !== undefined),
	);
	for (const [key, value] of Object.entries(caps)) {
		if (
			value !== undefined &&
			(!Number.isFinite(value) || value < 0 || (key !== "maxCostUsd" && !Number.isSafeInteger(value)))
		)
			throw new Error("Invalid " + key);
	}
	const slots = new Map(schedule(world, arc).map((slot) => [slot.id, slot]));
	if (grant.again) {
		const next = ask(world, arc, "evaluationRun", { view: "again", id: grant.again });
		if (next.status !== "ok") throw new Error(next.receipt.error ?? "No repeat");
		const repeat = next.value as unknown as Slot;
		slots.set(repeat.id, repeat);
	}
	const ids = [...new Set(grant.ids)];
	if (!ids.length || ids.some((id) => !slots.has(id))) throw new Error("Unknown scheduled id");
	const backing = world.home.backing(world.home.key("evaluationRun")!.backing!)!;
	const path = join(
		resolveBacking(world, backing).location,
		arc.startsWith("trial.") ? "frozen/arithmetic.json" : arc + ".json",
	);
	const scorerKey = JSON.parse(readFileSync(path, "utf8")).scorer ?? "score";
	if (!world.home.get(arc)?.keys.includes(scorerKey) || world.home.key(scorerKey)?.type !== "code")
		throw new Error("Expected an offline scorer");
	const scorer = world.sources.read(scorerKey);
	if (!scorer) throw new Error("Missing scorer");
	const root = join(world.dataDir, "evaluations", arc);
	const statePath = (id: string) => join(root, id, "state.json");
	const attemptPath = (id: string) => join(root, id, "attempt.json");
	function totals() {
		const attempts: Attempt[] = [];
		let sessions = 0;
		for (const id of ids) {
			const state = read<State>(statePath(id));
			sessions += state?.events.filter((e) => e.event === "dispatch").length ?? 0;
			const attempt = read<Attempt>(attemptPath(id));
			if (attempt) attempts.push(attempt);
			else if (!state && existsSync(join(root, id, "result.json"))) {
				sessions++;
				const old = read<{ evidence?: Attempt }>(join(root, id, "result.json"));
				if (old?.evidence?.responses) attempts.push(old.evidence);
			}
		}
		return usage(attempts, sessions);
	}
	return async (input: Record<string, unknown>, decision: Decision = "evaluate") => {
		const slot = typeof input.id === "string" ? slots.get(input.id) : undefined;
		if (!slot || !ids.includes(slot.id) || canonical(input) !== canonical(slot))
			throw new Error("Unauthorized or altered evaluation input");
		const { id, revision, question, condition, repeat } = slot;
		const verify = () => {
			const bytes = readFileSync(path, "utf8");
			if (fingerprint(bytes) !== "sha256:" + revision || world.sources.read(scorerKey) !== scorer)
				throw new Error("Definition or scorer changed");
			return JSON.parse(bytes);
		};
		const folder = join(root, id);
		const gradePath = join(folder, "grade.json");
		return exclusive(root, async () => {
			const spec = verify();
			const prior = read<State>(statePath(id));
			if (prior && prior.scorer !== fingerprint(scorer)) throw new Error("Scorer changed since reservation");
			if (!prior && existsSync(join(folder, "result.json"))) {
				const old = ask(world, arc, "evaluationRun", { id });
				if (old.status !== "ok") throw new Error("Unreadable saved result");
				const legacy = old.value as unknown as State;
				if (canonical(legacy.input) !== canonical(slot)) throw new Error("Saved input mismatch");
				return legacy;
			}
			if (prior && canonical(prior.input) !== canonical(slot)) throw new Error("Run id has different input");
			// Older launchers reserved an ID by creating its directory, before
			// writing any metadata. Treat an empty reservation as a possible call.
			const orphan = !prior && existsSync(folder);
			mkdirSync(folder, { recursive: true });
			const record: State = prior ?? {
				id,
				arc,
				scorer: fingerprint(scorer),
				input: slot,
				state: orphan ? "running" : "pending",
				pid: process.pid,
				events: orphan ? [{ event: "dispatch", at: null }] : [],
				ids,
				caps,
				usage: usage([], 0),
				error: null,
				overrun: null,
			};
			const result = () => ({ ...record, score: read<{ value: unknown }>(gradePath)?.value ?? null });
			function event(name: string) {
				record.events.push({ event: name, at: new Date().toISOString() });
				save(statePath(id), record);
			}
			// No other dispatcher can own this lock. A running reservation survived a crash.
			if (record.state === "running") {
				record.state = "interrupted";
				event("interrupted");
				record.usage = totals();
				save(statePath(id), record);
			}
			if (record.state === "interrupted") {
				if (decision === "abandon") {
					record.state = "abandoned";
					event("abandoned");
				}
				if (decision !== "resume") return result();
			} else if (record.state !== "pending" && record.state !== "stopped") return result();
			else if (decision === "cancel") {
				record.state = "cancelled";
				event("cancelled");
				return result();
			} else if (decision !== "evaluate") throw new Error("Expected an interrupted slot");
			const saved = read<Attempt>(attemptPath(id));
			if (
				saved &&
				(saved.id !== id ||
					saved.evaluation !== arc ||
					saved.revision !== revision ||
					canonical(saved.slot) !== canonical({ question, condition, repeat }))
			)
				throw new Error("Saved attempt identity mismatch");
			const used = totals();
			if (
				prior?.state === "stopped" &&
				canonical([prior.ids, prior.caps, prior.usage]) === canonical([ids, caps, used])
			)
				return result();
			Object.assign(record, { pid: process.pid, ids, caps, usage: used, error: null });
			// A scripted call can finish before the attempt file reaches disk.
			// Collect its durable answer without reserving a second dispatch.
			const recovery = decision === "resume" && !saved ? grant.recover?.(slot) : undefined;
			const stop = !saved && !recovery && limit(caps, record.usage);
			if (stop) {
				record.state = prior?.state === "interrupted" ? "interrupted" : "stopped";
				record.error = stop;
				event("stopped");
				return result();
			}
			const snapshot = () => {
				for (const [file, hash] of Object.entries(spec.snapshot ?? {})) {
					if (
						!snapshotRoot ||
						createHash("sha256")
							.update(readFileSync(join(snapshotRoot, file)))
							.digest("hex") !== hash
					)
						throw new Error("Input changed or missing snapshot root: " + file);
				}
			};
			try {
				snapshot();
				if (decision === "resume") event("resumed");
				if (!saved) {
					const config = spec.conditions[condition];
					const draft = slot.universe === undefined ? undefined : spec.universes[slot.universe];
					const source = draft ? canonical(draft) : "";
					const task = spec.questions[question];
					const prompt = [task.prompt, task.format, "Reply with JSON only, without Markdown fences."]
						.filter(Boolean)
						.join("\n");
					const sources: Record<string, string> = { prompt: fingerprint(prompt).slice(7) };
					for (const [file, hash] of Object.entries(spec.snapshot ?? {})) sources["snapshot/" + file] = String(hash);
					const subject: Attempt["subject"] =
						slot.universe === undefined
							? { driver: "model", config: { inline: config.inline }, sources }
							: {
									driver: "arc-pi",
									config: {
										universe: slot.universe,
										handleForm: slot.handleForm!,
										hold: config.hold ?? Object.keys(draft.subjects),
									},
									sources,
								};
					if (source) sources.universe = fingerprint(source).slice(7);
					if (config.inline !== undefined) sources.inline = fingerprint(config.inline).slice(7);
					const identity = { id, evaluation: arc, revision, slot: { question, condition, repeat }, subject };
					let attempt: Attempt;
					if (recovery) {
						event("recovered");
						attempt = {
							...identity,
							...recovery,
							given: { prompt, inline: config.inline, opening: [] },
							responses: [],
							trace: null,
							traceMissing: "Only the scripted provider journal survived interruption.",
						};
					} else {
						record.state = "running";
						event("dispatch");
						// Each observed provider request is recorded before its response, so a crash leaves it counted.
						attempt = await runSession(provider, identity, prompt, source, backings, () => event("request"));
					}
					save(attemptPath(id), attempt);
				}
				sealAttempt(world, arc, id);
				const attempt = read<Attempt>(attemptPath(id))!;
				record.summary = derive(attempt);
				verify();
				snapshot();
				record.state = attempt.state;
				record.error = attempt.error;
				if (attempt.state === "completed") {
					if (attempt.answer.parsed === undefined) throw new Error("Missing parsed answer");
					const savedGrade = read<Answer>(gradePath);
					const grade = savedGrade ?? ask(world, arc, scorerKey, { question, answer: attempt.answer.parsed });
					if (
						grade.status !== "ok" ||
						(grade.value as { revision: string }).revision !== revision ||
						grade.receipt.source !== fingerprint(scorer)
					)
						throw new Error(grade.receipt.error ?? "Scorer revision changed");
					if (!savedGrade) save(gradePath, grade);
					recordGrade(world, arc, id, revision, Object.keys(spec.references[question]), grade);
				}
			} catch (error) {
				record.state = "failed";
				record.error = String(error);
			}
			record.usage = totals();
			record.overrun = limit(caps, record.usage, true);
			event(record.state);
			return result();
		});
	};
}
