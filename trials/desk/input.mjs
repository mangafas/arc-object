// Run against a synced desk. All evidence comes through bin/arc ask.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";

function select(args) {
	const output = execFileSync("bin/arc",["ask","step4Spike","experiment",JSON.stringify(args)],
		{stdio:["ignore","pipe","pipe"]});
	const v = JSON.parse(output);
	assert.equal(v.status,"ok");
	return v;
}

const columns = ["C/H2","C/H3"];
const v = select({view:"selection",columns,baseline:columns[0],challenger:columns[1],by:["task"],measures:["input"]});
assert.equal(v.nextOffset,null);
assert.equal(v.tasks,24);
const higher = v.rows.filter(row => row.comparison.input.difference > 0);
assert.equal(higher.length,12);
const largest = higher.sort((a,b) => b.comparison.input.difference - a.comparison.input.difference)[0];
assert.equal(largest.task,"adapt-6");
const {baseline,challenger} = largest.comparison.input;
assert.deepEqual([baseline,challenger],[24851,148188]);
const details = select({...v.members,where:largest.where});
assert.equal(details.rows.length,6);
console.log("C/H3 higher on",higher.length,"of",v.tasks,"tasks. adapt-6",baseline,"→",challenger);
console.table(details.rows.map(({condition,repeat,id,input}) => ({condition,repeat,id,input})));

const setups = select({view:"selection",snapshot:v.snapshot,measures:["correct","scheduled","ask_errors"]});
console.table(setups.rows.map(({condition,correct,scheduled,ask_errors}) => ({condition,correct,scheduled,ask_errors})));
