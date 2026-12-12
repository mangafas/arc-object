/** Independent Step 4 audit. Read the captured rows directly and reapply the original scorer. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = process.argv[2] ?? process.env.ARC_SPIKE_ROOT ?? join(homedir(), "code/arc-core/tools/arc-object");
// Independent pins so a change to the adapter cannot also change the audit baseline.
const pinned: Record<string, string> = {
	"results/runs.jsonl": "b9cb48ec203c6498c291c4ddaa82639b261ffe75cfb5ad6d559c35aebed2a161",
	"eval/tasks.json": "7da5078a738de8434202f01411a93e49a3148562f1ca98cdfac1cca01733ec43",
};
const inputs: Record<string, string> = {};
const drift: string[] = [];
function read(name: string): string {
	const data = readFileSync(join(root, name));
	inputs[name] = createHash("sha256").update(data).digest("hex");
	if (pinned[name] && inputs[name] !== pinned[name]) {
		drift.push(name);
		console.error(`source drift: ${name} expected ${pinned[name]}, got ${inputs[name]}`);
		process.exitCode = 1;
	}
	return data.toString("utf8");
}

// Only execute the reviewed, standalone scorer. Importing run.ts would start a model run.
const scorer = "src/eval/score.ts";
read(scorer);
assert.equal(inputs[scorer], "0e9846959040622845b19f12a07e4074b46387d6919c79450c5aa4dcb5a09446", "unreviewed scorer");
const { isCorrect } = await import(pathToFileURL(join(root, scorer)).href);
const tasks: { id: string; answer: string }[] = JSON.parse(read("eval/tasks.json")).tasks;
const answers = new Map(tasks.map((t) => [t.id, t.answer]));
assert.equal(answers.size, tasks.length, "ambiguous task id");

const scheduled = new Set<string>();
for (const { id } of tasks) {
	for (const condition of ["P|H2", "T|H2", "C|H1", "C|H2", "C|H3"]) {
		for (const run of [1, 2, 3]) scheduled.add(`${id}|${condition}|${run}`);
	}
}

type Outcome = { line: number; run: number; answer: string | null; expected: string; correct: boolean };
const groups = new Map<string, Outcome[]>();
const observed = new Set<string>();
const ids = new Set<string>();
let correct = 0;
let errors = 0;
let askErrors = 0;
const rows = read("results/runs.jsonl").split("\n");
if (rows.at(-1) === "") rows.pop();
for (const [index, text] of rows.entries()) {
	const { cell, task, arm, handle_form, run, expected, answer, correct: recorded, error, ask_errors } = JSON.parse(text);
	const group = [task, arm, handle_form].join("|");
	assert.equal(cell, `${group}|${run}`);
	assert(Number.isInteger(run) && scheduled.has(cell), `unscheduled attempt ${cell}`);
	assert(!ids.has(cell), `ambiguous attempt ${cell}`);
	ids.add(cell);
	observed.add(task);
	assert(answers.has(task), `unknown task ${task}`);
	assert.equal(answers.get(task), expected, cell);
	const score = isCorrect(expected, answer ?? undefined);
	assert.equal(score, recorded, `score mismatch for ${cell}`);
	correct += Number(score);
	errors += Number(error !== null);
	askErrors += ask_errors;
	if (!groups.has(group)) groups.set(group, []);
	groups.get(group)!.push({ line: index + 1, run, answer, expected, correct: score });
}

assert.equal(ids.size, scheduled.size, `missing attempts: ${[...scheduled].filter((id) => !ids.has(id)).join(", ")}`);

const attemptsPerCell: Record<number, number> = {};
type Cell = { cell: string; outcomes: Outcome[] };
const failed: Cell[] = [];
const mixed: Cell[] = [];
for (const [cell, outcomes] of groups) {
	attemptsPerCell[outcomes.length] = (attemptsPerCell[outcomes.length] ?? 0) + 1;
	if (outcomes.every((r) => r.correct)) continue;
	(outcomes.some((r) => r.correct) ? mixed : failed).push({ cell, outcomes });
}
const matchesClaim = correct === 344 && rows.length === 360;
console.log(JSON.stringify({
	inputs, drift, scheduled: scheduled.size, attempts: rows.length, correct, matchesClaim, tasks: observed.size,
	cells: groups.size, attemptsPerCell, errors, askErrors, failed, mixed,
}, null, 2));
if (!matchesClaim) process.exitCode = 1;
