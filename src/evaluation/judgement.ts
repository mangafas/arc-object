import { existsSync, linkSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { ask, askAsync, canonical, fingerprint, type Answer } from "../core/ask.ts";
import { isId } from "../core/home.ts";
import { receiptId, type Receipt } from "../core/receipts.ts";
import type { Args, Json } from "../core/runners.ts";
import type { World } from "../core/world.ts";
import { adoptEvidence } from "./verify.ts";

type Verdict = {
	fields: Record<string, string>;
	note: string;
	status?: string;
	key?: string;
	source?: string;
	reviewer?: string;
	at?: string;
	receipt?: Receipt;
};
type Target = {
	arc: string;
	attempt: string;
	revision: string;
	kind: string;
	names: string[];
	evidence: string[];
	original?: Verdict;
	question?: string;
	prompt?: string;
	reference?: Json;
	answer?: Json;
	status?: string;
};
const digest = (v: unknown) => fingerprint(canonical(v)).slice(7, 39);

function assessment(t: Target, v: Verdict, original: boolean, imported: boolean, operation?: string) {
	const { arc, attempt, revision, names, evidence } = t;
	const won = ["correct", "pass", "justified abstention"];
	if (
		!v.fields ||
		typeof v.fields !== "object" ||
		Array.isArray(v.fields) ||
		canonical(Object.keys(v.fields).sort()) !== canonical([...names].sort())
	)
		throw new Error("Give a verdict for every field");
	const fields = Object.fromEntries(
		names.map((name) => {
			const verdict = v.fields[name];
			if (!original && ![...won, "incorrect", "fail", "missing", "invalid", "abstained"].includes(verdict))
				throw new Error("Invalid verdict for " + name);
			return [name, { verdict, points: Number(won.includes(verdict)), possible: 1 }];
		}),
	);
	const points = Object.values(fields).reduce((n, f) => n + f.points, 0);
	const possible = names.length;
	const status =
		v.status ??
		(t.kind === "study"
			? points === possible
				? "pass"
				: "fail"
			: points === possible
				? "correct"
				: points
					? "partial"
					: "incorrect");
	const judge = v.reviewer ?? v.key + "@" + v.source;
	const identity = [arc, attempt, revision, original ? "original" : ["operation", operation ?? randomUUID()]];
	const id = "judgement." + arc + "." + digest(identity);
	const attemptArc = "attempt." + arc + "." + (isId(attempt) ? attempt : digest(attempt));
	return {
		id,
		arc,
		attempt,
		attemptArc,
		revision,
		judge,
		key: v.key,
		source: v.source,
		reviewer: v.reviewer,
		default: original,
		imported,
		status,
		fields,
		points,
		possible,
		note: v.note,
		evidence,
		at: v.at ?? new Date().toISOString(),
		receipt: v.receipt,
		outputReceipt: receiptId(id),
	};
}

type Judgement = ReturnType<typeof assessment>;

// Publish complete canonical bytes without replacing an earlier judgement, even on concurrent replay.
function publish(world: World, j: Judgement) {
	const dir = join(world.dataDir, "judgements", j.arc);
	mkdirSync(dir, { recursive: true });
	const path = join(dir, j.id + ".json");
	if (!existsSync(path)) {
		const tmp = join(dir, randomUUID());
		writeFileSync(tmp, canonical(j), { mode: 0o600, flush: true });
		try {
			linkSync(tmp, path);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
		} finally {
			unlinkSync(tmp);
		}
	}
	const bytes = readFileSync(path, "utf8");
	const saved = JSON.parse(bytes) as Judgement;
	for (const key of ["id", "attemptArc", "revision", "judge", "fields", "status", "default"] as const)
		if (canonical(saved[key]) !== canonical(j[key])) throw new Error("Conflicting saved judgement");
	if (saved.outputReceipt !== j.outputReceipt) throw new Error("Changed judgement receipt");
	if (!j.default && saved.note !== j.note) throw new Error("Different review for this operation");
	for (const id of [j.attemptArc, j.id]) {
		world.home.ensure(id);
		const have = world.home.get(id)!.keys;
		if (!have.includes("judgement")) world.home.setKeys(id, [...have, "judgement"]);
	}
	world.links.link(j.id, "judges", j.attemptArc);
	const prior = world.receipts.get(saved.outputReceipt);
	if (prior && prior.output !== fingerprint(bytes)) throw new Error("Changed judgement bytes");
	if (!prior) {
		const result = ask(world, j.id, "judgement", {}, { askId: j.id });
		if (result.receipt.output !== fingerprint(bytes))
			throw new Error(result.receipt.error ?? "Judgement read mismatch");
	}
	return saved;
}

export function migrateJudgements(world: World) {
	// Tracked seals first, so a published attempt's arc carries its seal before its judgements.
	adoptEvidence(world);
	const archived = [];
	if (world.home.get("workbench")?.keys.includes("localRun")) {
		const history = ask(world, "workbench", "localRun");
		const runs = (history.value as { runs?: { archived?: boolean; id: string; kind: string }[] })?.runs ?? [];
		for (const run of runs.filter((r) => r.archived)) {
			const arc = "trial." + run.id;
			world.home.ensure(arc);
			if (run.kind === "local")
				world.home.setKeys(arc, ["localRun", "experiment", "observation", "scriptScore", "judgement", "rubric"]);
			else {
				world.home.setKeys(arc, ["localRun"]);
				archived.push(arc);
			}
		}
	}
	for (const arc of world.home.list({ key: "experiment" })) {
		if (!world.home.get(arc)?.keys.includes("judgement")) continue;
		if (world.home.get(arc)?.keys.includes("evaluationRun")) {
			const grades = ask(world, arc, "evaluationRun", { view: "grades" });
			if (!Array.isArray(grades.value)) throw new Error(grades.receipt.error ?? "Missing grades");
			for (const row of grades.value as unknown as { id: string; revision: string; names: string[]; grade: Answer }[])
				recordGrade(world, arc, row.id, row.revision, row.names, row.grade, true);
			continue;
		}
		const result = ask(world, arc, "judgement", { view: "originals" });
		if (result.status === "error") throw new Error(result.receipt.error);
		if (!Array.isArray(result.value)) continue;
		world.home.transaction(() => {
			for (const t of result.value as unknown as Target[]) publish(world, assessment(t, t.original!, true, true));
		});
	}
	for (const arc of archived) {
		const r = ask(world, arc, "localRun").value as {
			at: string;
			judgement?: { attempt: string; updated: boolean; scorer: string };
		};
		if (!r.judgement) continue;
		const { attempt, updated, scorer } = r.judgement;
		const target = ask(world, "step4Spike", "judgement", { view: "target", id: attempt });
		if (target.status !== "ok") continue;
		const t = target.value as unknown as Target;
		t.evidence.push(arc);
		publish(
			world,
			assessment(
				t,
				{
					key: "spikeScore",
					source: "sha256:" + scorer,
					at: r.at,
					note: "Archived rescore",
					fields: { answer: updated ? "correct" : "incorrect" },
				},
				false,
				true,
				arc,
			),
		);
	}
}

function scored(t: Target, grade: Answer): Verdict {
	const value = grade.value as { revision: string; fields: Record<string, string>; status: string; scorer?: string };
	if (grade.status !== "ok" || value.revision !== t.revision)
		throw new Error(grade.receipt.error ?? "Wrong scorer revision");
	return {
		key: grade.receipt.key,
		source: value.scorer ?? grade.receipt.source!,
		at: grade.receipt.at,
		receipt: grade.receipt,
		status: value.status,
		note: "Scored against the saved reference",
		fields: Object.fromEntries(t.names.map((name) => [name, value.fields[name] ?? value.status])),
	};
}

export function recordGrade(
	world: World,
	arc: string,
	attempt: string,
	revision: string,
	names: string[],
	grade: Answer,
	imported = false,
) {
	const t = { arc, attempt, revision, names, kind: "evaluation", evidence: [attempt, grade.receipt.id] };
	return publish(world, assessment(t, scored(t, grade), true, imported));
}

export async function judgeAttempt(world: World, input: Record<string, unknown>, allowRubric = false) {
	const { arc, attempt, action, id } = input;
	const allowed = ["arc", "attempt", "action", "id", ...(action === "review" ? ["note", "fields", "reviewer"] : [])];
	if (Object.keys(input).some((k) => !allowed.includes(k))) throw new Error("Unexpected judgement input");
	if (
		typeof arc !== "string" ||
		typeof attempt !== "string" ||
		(id !== undefined && typeof id !== "string") ||
		!world.home.get(arc)?.keys.includes("experiment")
	)
		throw new Error("Expected an experiment and saved attempt");
	const result = ask(world, arc, "judgement", { id: attempt, view: "target" });
	if (result.status !== "ok") throw new Error(result.receipt.error ?? "No saved attempt");
	const t = result.value as unknown as Target;
	if (["missing", "pending", "blocked", "unknown"].includes(t.status!)) throw new Error("No saved answer");
	if (t.original) publish(world, assessment(t, t.original, true, true));
	let verdict: Verdict;
	if (action === "review") {
		const { reviewer, fields, note } = input;
		if (
			typeof reviewer !== "string" ||
			!reviewer.trim() ||
			reviewer.trim() === "default" ||
			world.home.key(reviewer.trim()) ||
			reviewer.includes("@") ||
			typeof note !== "string" ||
			!note.trim()
		)
			throw new Error("Expected a named reviewer and note");
		verdict = { reviewer: reviewer.trim(), fields: fields as Verdict["fields"], note: note.trim() };
	} else if (action === "rubric" && allowRubric) {
		const answer = await askAsync(world, arc, "rubric", {
			question: t.prompt!,
			answer: t.answer!,
			reference: t.reference!,
			fields: t.names,
		});
		if (answer.status !== "ok") throw new Error(answer.receipt.error ?? "No rubric answer");
		const { fields, note } = JSON.parse(String(answer.value));
		if (typeof note !== "string" || !note.trim()) throw new Error("Missing rationale");
		verdict = { key: "rubric", source: answer.receipt.source!, receipt: answer.receipt, fields, note };
	} else if (action === "rescore") {
		const key = t.original?.key;
		if (!key || world.home.key(key)?.type !== "code") throw new Error("No offline scorer");
		const args: Args =
			t.kind === "historical"
				? { id: attempt }
				: t.kind === "local"
					? { question: t.question!, answer: { answer: t.answer! }, id: attempt }
					: { question: t.question!, answer: JSON.parse(String(t.answer)) };
		const grade = ask(world, arc, key, args);
		verdict = scored(t, grade);
	} else throw new Error("Expected review, rescore or an authorized rubric");
	const saved = publish(world, assessment(t, verdict, false, false, id));
	return { id: saved.id, arc, state: "completed", judgement: saved };
}
