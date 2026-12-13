// Offline design check. Exercise the public representations in a disposable home.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ask } from "../../src/core/ask.ts";
import { readHomeFile, sync } from "../../src/core/sync.ts";
import { openWorld, closeWorld } from "../../src/core/world.ts";

const dataDir = mkdtempSync(join(tmpdir(), "desk-composition-"));
const world = openWorld({dataDir});
function read(arc, key, args = {}) {
	const result = ask(world, arc, key, args);
	assert.equal(result.status, "ok", result.receipt.error);
	return result.value;
}

// Keep the task and its original groups together. A filter selects tasks,
// so evidence from the other conditions survives the filter.
function byCondition(tasks) {
	return Object.groupBy(tasks.flatMap(q => q.groups), g => g.name);
}
function total(groups, field) {
	if (!groups?.length || groups.some(g => g[field] == null)) return null;
	return groups.reduce((sum, g) => sum + g[field], 0);
}
function change(task, field, from, to) {
	const groups = byCondition([task]);
	const sides = [groups[from]?.[0], groups[to]?.[0]];
	if (sides.some(g => !g || !g.scheduled || g.scheduled !== g.attempted || g[field] == null)) return null;
	if (sides[0].scheduled !== sides[1].scheduled) return null;
	return sides[1][field] - sides[0][field];
}
// A source ordered by task can answer this question without holding a task list.
function increases(tasks, difference) {
	let count = 0, increased = 0, incomplete = 0, largest = null;
	for (const task of tasks) {
		count++;
		const d = difference(task);
		if (d == null) incomplete++;
		else if (d > 0) {
			increased++;
			if (!largest || d > difference(largest)) largest = task;
		}
	}
	return {count,increased,incomplete,largest};
}
function open(source, attempt) {
	const result = read(source.arc, "observation", {id:attempt.id});
	assert.equal(result.arc, source.arc);
	assert.equal(result.item.id, attempt.id);
	assert.equal(result.snapshot, source.snapshot, "stale selection");
	return result;
}

try {
	const file = readHomeFile("home.json");
	const { step4, studies, evaluations } = file.populations;
	sync(world, {...file, populations:{step4, studies, evaluations}});
	const source = read("step4Spike", "experiment");
	assert.equal(source.status, "ok");
	const tasks = source.questions;
	const all = byCondition(tasks);
	const compact = read(source.arc,"experiment",{
		view:"selection", columns:["P/H2","C/H2"], scope:"recurring", basis:"P/H2",
		snapshot:source.snapshot, measures:["scheduled","correct"],
	});
	assert.deepEqual(compact.rows.map(r => [r.condition,r.scheduled,r.correct]),[["P/H2",15,0],["C/H2",15,15]]);
	const mixed = read(source.arc,"experiment",{view:"selection",scope:"mixed",basis:"P/H2",by:["task"]});
	assert.equal(mixed.tasks,1);
	assert.equal(mixed.rows[0].task,"fanout-total-chars-500");
	const pasted = q => byCondition([q])["P/H2"][0];
	const recurring = tasks.filter(q => pasted(q).recurring);
	const subset = byCondition(recurring);
	assert.equal(recurring.length, 5);
	assert.deepEqual(["P/H2","C/H2"].map(k => [total(subset[k],"correct"),total(subset[k],"scheduled")]),
		[[0,15],[15,15]]);
	assert.deepEqual([0,1,2,3].map(n => tasks.filter(q => pasted(q).correct === n).length), [5,0,1,18]);

	// Same comparison, new measure. A total can move opposite to an individual task.
	const from = "C/H2", to = "C/H3";
	const comparison = read(source.arc,"experiment",{view:"selection",snapshot:source.snapshot,
		columns:[from,to],baseline:from,challenger:to,by:["task"],measures:["input","correct"]});
	const delta = row => row.comparison.input.difference;
	assert.ok(comparison.rows.every(row => row.comparison.correct.difference === 0 && delta(row) !== null));
	const {increased,largest} = increases(comparison.rows,delta);
	const overall = comparison.totals.comparison.input.difference;
	assert.equal(overall, comparison.rows.reduce((n,row) => n + delta(row), 0));
	assert.deepEqual([overall,increased,largest.task,delta(largest)],[-69100,12,"adapt-6",123337]);
	const worst = tasks.find(q => q.task === largest.task);
	const members = read(source.arc,"experiment",{...comparison.members,where:largest.where});
	assert.equal(members.groups,6);
	assert.deepEqual(members.rows.map(r => r.input),[6976,8903,8972,8187,69799,70202]);
	const sides = byCondition([worst]);
	const evidence = [from,to].map(name => {
		const group = sides[name][0];
		const observations = group.attempts.map(a => open(source,a));
		assert.equal(group.input, observations.reduce((n,o) => {
			const r = o.item.record;
			assert.deepEqual([r.task,r.condition],[worst.task,name]);
			return n + r.input_tokens + r.cached_tokens + r.cache_write_tokens;
		},0));
		return {name,input:group.input,ids:observations.map(o => o.item.id)};
	});
	const group = sides[to][0];
	assert.throws(() => open({...source,snapshot:"different"},group.attempts[0]), /stale selection/);
	assert.equal(change(worst,"input",to,from),-delta(largest));
	assert.equal(change({...worst,groups:worst.groups.toReversed()},"input",from,to),delta(largest));

	// Unrecorded, unknown and unequal exposure each block this comparison.
	const check = q => change(q,"input",from,to);
	for (const patch of [{attempted:2}, {input:null}, {scheduled:2,attempted:2}]) {
		const changed = {...worst,groups:worst.groups.map(g => g === group ? {...g,...patch} : g)};
		assert.equal(check(changed),null);
		assert.equal(increases([changed],check).incomplete,1);
	}
	assert.equal(check({...worst,groups:worst.groups.filter(g => g !== group)}),null);

	// A review has evidence and a status but no pooled correctness or dense schedule.
	const study = read("studyRetest","experiment");
	const groups = byCondition(study.questions);
	assert.equal(total(Object.values(groups).flat(),"scheduled"),17);
	assert.ok(study.questions.length * study.conditions.length > 17);
	const gaps = Object.values(groups).flatMap(gs => gs.flatMap(g => g.attempts))
		.filter(a => a?.status === "inconclusive");
	assert.equal(gaps.length,1);
	assert.equal(open(study,gaps[0]).item.record.task,"C2-human");
	assert.equal(study.totals.correct,null);

	// Partial credit on one submission is one judgement, not six attempts.
	const grade = read("energyRisk","score",{question:"jointShock",answer:{worstId:"EN-005"}});
	assert.deepEqual([grade.status,grade.points,grade.possible],["partial",1,6]);
	const finding = {arc:source.arc,snapshot:source.snapshot,from,to,measure:"input",scope:"all",
		scheduledPerCondition:total(all[to],"scheduled"),delta:overall,increased,tasks:tasks.length,
		largestIncrease:{task:worst.task,delta:delta(largest),evidence}};
	console.log(JSON.stringify(finding,null,2));
	console.log("JSON bytes, full experiment and finding:", ...[source,finding].map(v => Buffer.byteLength(JSON.stringify(v))));
	// Stress the reduction only. No claim about the storage reader or model.
	function* repeated(rows) {
		for (let i=0; i<10000; i++) yield* rows;
	}
	const stress = increases(repeated(tasks),check);
	assert.deepEqual(increases(repeated(comparison.rows),delta).increased,stress.increased);
	console.log("Stream",stress.count,stress.increased,stress.incomplete,stress.largest.task);
	assert.deepEqual([stress.count,stress.increased,stress.incomplete,stress.largest.task],
		[240000,120000,0,"adapt-6"]);
} finally {
	closeWorld(world);
	rmSync(dataDir,{recursive:true,force:true});
}
