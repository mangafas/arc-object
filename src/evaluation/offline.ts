import { createModels, fauxAssistantMessage, fauxProvider } from "@earendil-works/pi-ai";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ask, canonical, fingerprint } from "../core/ask.ts";
import type { World } from "../core/world.ts";
import { evaluationCommand, schedule, type Decision } from "./command.ts";
import { exclusive, read, save, type Caps } from "./save.ts";
import { scripted, type Request } from "./scripted.ts";

type Plan = {
	tasks: { id: string; question: string; numbers: number[] }[];
	missing: string[];
	maxCalls: number;
	timeoutMs: number;
	pauseAfterOne: boolean;
	versions: { definition: string };
};
type Options = Caps & { again?: string; plan?: Plan };

// The provider journal is authoritative for scripted timeouts. A resume can
// collect a finished call, but must never infer the result of a missing one.
function logged(path: string, id: string) {
	if (!existsSync(path)) return;
	const db = new DatabaseSync(path, { readOnly: true });
	try {
		return db.prepare("select request,at,ended,answer,error,wallMs from calls where id=?").get(id);
	} finally {
		db.close();
	}
}

export async function runOffline(
	world: World,
	arc: string,
	ids: string[],
	options: Options,
	decision: Decision = "evaluate",
) {
	const faux = fauxProvider();
	const models = createModels();
	models.setProvider(faux.provider);
	const model = faux.getModel();
	const { plan, again, ...caps } = options;
	if (arc.startsWith("trial.") && !plan) throw new Error("Expected a scripted grant");
	const slots = schedule(world, arc);
	if (again) {
		const next = ask(world, arc, "evaluationRun", { id: again, view: "again" });
		if (next.status !== "ok") throw new Error(next.receipt.error ?? "No repeat");
		slots.push(next.value as unknown as (typeof slots)[number]);
	}
	const provider = { models, maxRetries: 0, agent: { model: { provider: model.provider, modelId: model.id } } };
	const journal = join(world.dataDir, "runs/provider.sqlite");
	function request(slot: (typeof slots)[number]): Request {
		const task = plan!.tasks.find((t) => t.id === slot.question)!;
		return { question: task.question, numbers: task.numbers, condition: slot.condition };
	}
	const dispatch = evaluationCommand(world, provider, {
		arc,
		ids,
		again,
		...caps,
		recover: plan
			? (slot) => {
					const row = logged(journal, slot.id);
					if (!row?.ended || row.request !== JSON.stringify(request(slot)))
						throw new Error("No verified scripted outcome. Cancel or inspect the provider log.");
					const parsed = { answer: row.answer as string | null };
					return {
						state: row.error ? "failed" : "completed",
						answer: row.error ? { raw: null } : { parsed, raw: JSON.stringify(parsed) },
						error: row.error as string | null,
						started: String(row.at),
						elapsedMs: Number(row.wallMs),
					};
				}
			: undefined,
	});
	const results = [];
	for (const id of new Set(ids)) {
		const slot = slots.find((s) => s.id === id)!;
		let step = decision;
		if (plan) {
			const input = request(slot);
			const folder = join(world.dataDir, "evaluations", arc, id);
			const prior = read<{ state: string }>(join(folder, "state.json"));
			const interrupted = prior?.state === "running" || prior?.state === "interrupted";
			if (decision === "resume" && !interrupted) step = "evaluate";
			if (decision === "cancel" && interrupted) step = "abandon";
			faux.setResponses([
				async () => {
					await scripted(journal, arc.slice(6), id, input, plan.timeoutMs);
					const row = logged(journal, id)!;
					return row.error
						? fauxAssistantMessage("", { stopReason: "error", errorMessage: String(row.error) })
						: fauxAssistantMessage(JSON.stringify({ answer: row.answer }));
				},
			]);
		} else faux.setResponses([fauxAssistantMessage("null")]);
		const result = await dispatch(slot, step);
		results.push(result);
		if (
			result.state === "stopped" ||
			result.state === "interrupted" ||
			(plan?.pauseAfterOne && decision === "evaluate")
		)
			break;
	}
	return results;
}

export async function offlineCommand(world: World, input: Record<string, unknown>) {
	const { arc, id, action, grant, again } = input;
	if (
		typeof arc !== "string" ||
		typeof id !== "string" ||
		typeof action !== "string" ||
		!["evaluate", "resume", "cancel", "abandon"].includes(action) ||
		Object.keys(input).some((k) => !["arc", "id", "action", "grant", "again"].includes(k))
	)
		throw new Error("Invalid command");
	if (arc !== "workbench") {
		if (
			arc.startsWith("trial.") ||
			canonical(grant) !== canonical({ maxSessions: 1 }) ||
			(again !== undefined && typeof again !== "string")
		)
			throw new Error("Expected a single offline session grant");
		const [result] = await runOffline(world, arc, [id], { maxSessions: 1, again }, action as Decision);
		return result;
	}
	if (!world.home.get(arc)?.keys.includes("localRun")) throw new Error("This home has no local workbench");
	if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id) || again !== undefined || action === "abandon")
		throw new Error("Invalid local operation");
	const trial = "trial." + id;
	const root = join(world.dataDir, "evaluations", trial);
	const file = join(root, "grant.json");
	const log = join(world.dataDir, "runs");
	if (existsSync(join(log, fingerprint(canonical(id)).slice(7), "state.json")))
		throw new Error("Archived operation is read-only");
	const config = grant as Partial<Plan>;
	if (
		action === "evaluate"
			? !grant ||
				typeof grant !== "object" ||
				Array.isArray(grant) ||
				Object.keys(grant).some((k) => !["maxCalls", "timeoutMs", "pauseAfterOne"].includes(k))
			: grant !== undefined
	)
		throw new Error("Expected a scripted grant with evaluate only");
	return exclusive(join(root, ".batch"), async () => {
		const preview = ask(world, "workbench", "localRun", { view: "preview" });
		if (preview.status !== "ok") throw new Error(preview.receipt.error);
		const base = preview.value as unknown as Plan;
		if (base.missing.length) throw new Error("Missing reviewed provider");
		const prior = read<{ id: string; plan: Plan; planHash: string }>(file);
		if (action !== "evaluate" && !prior) throw new Error("Unknown operation");
		const plan = { ...base, pauseAfterOne: false, ...(config ?? prior!.plan) };
		if (
			!Number.isInteger(plan.maxCalls) ||
			plan.maxCalls < 0 ||
			plan.maxCalls > base.maxCalls ||
			!Number.isInteger(plan.timeoutMs) ||
			plan.timeoutMs < 1 ||
			plan.timeoutMs > base.timeoutMs ||
			typeof plan.pauseAfterOne !== "boolean"
		)
			throw new Error("Invalid grant");
		if (
			prior &&
			(prior.id !== id ||
				prior.planHash !== fingerprint(canonical(prior.plan)) ||
				canonical(prior.plan) !== canonical(plan) ||
				canonical({
					...base,
					timeoutMs: plan.timeoutMs,
					maxCalls: plan.maxCalls,
					pauseAfterOne: plan.pauseAfterOne,
				}) !== canonical(plan))
		)
			throw new Error("Run has different inputs");
		world.home.ensure(trial);
		world.home.setKeys(trial, [
			"localRun",
			"experiment",
			"observation",
			"evaluationRun",
			"scriptScore",
			"judgement",
			"rubric",
		]);
		const slots = schedule(world, trial);
		if (slots.some((s) => s.revision !== plan.versions.definition)) throw new Error("Changed definition");
		if (!prior) save(file, { id, plan, planHash: fingerprint(canonical(plan)), at: new Date().toISOString() });
		mkdirSync(log, { recursive: true });
		const decision = action as Decision;
		const ids = slots.map((s) => s.id);
		await runOffline(world, trial, ids, { plan, maxSessions: plan.maxCalls }, decision);
		const result = ask(world, trial, "localRun");
		if (result.status !== "ok") throw new Error(result.receipt.error);
		return { id, arc: trial, state: (result.value as { state: string }).state };
	});
}

export async function runArgs(world: World, [arc, ...args]: string[]) {
	const ids: string[] = [];
	const caps: Caps = {};
	let decision: Decision = "evaluate";
	while (args.length) {
		const arg = args.shift()!;
		if (!arg.startsWith("--")) ids.push(arg);
		else if (arg === "--resume" || arg === "--abandon" || arg === "--cancel") decision = arg.slice(2) as Decision;
		else {
			const value = Number(args.shift());
			if (arg === "--max-sessions") caps.maxSessions = value;
			else if (arg === "--max-input-tokens") caps.maxInputTokens = value;
			else if (arg === "--max-cost-usd") caps.maxCostUsd = value;
			else throw new Error("Unknown option " + arg);
		}
	}
	if (!arc || !ids.length) throw new Error("Expected an evaluation and scheduled IDs");
	return runOffline(world, arc, ids, caps, decision);
}
