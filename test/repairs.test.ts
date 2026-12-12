import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const desk = readFileSync("src/ui/desk.js", "utf8");

test("a shared run link restores only an identity, never an action or filter", () => {
	const { deskLocation, deskSelection } = runInNewContext(desk + "\n({deskLocation,deskSelection})");
	const state = {view:"run",operation:"my-work",args:{query:"private"},action:"start"};
	const hash = deskLocation(state);
	assert.equal(hash, "#/desk/trial.my-work");
	assert.deepEqual(JSON.parse(JSON.stringify(deskSelection(hash))), {view:"run",operation:"my-work"});
	assert.equal(deskLocation({arc:"studyR2",args:state.args}), "#/desk/studyR2");
	assert.equal(deskSelection("#/desk/studyR2").arc, "studyR2");
	assert.equal(deskSelection("#/desk/trial.x/resume"), null);
	assert.equal(deskLocation({view:"new",operation:"preview"}), "#/desk");
});

test("experiment pages can be bookmarked without pins or filters", () => {
	const {deskLocation, deskSelection} = runInNewContext(desk + "\n({deskLocation,deskSelection})");
	for (const view of ["catalog","reviews","history"]) {
		const hash = deskLocation({view, pins:[{id:"private"}], runFilter:"local"});
		assert.deepEqual(JSON.parse(JSON.stringify(deskSelection(hash))), {view});
		assert.doesNotMatch(hash, /private|local/);
	}
	assert.equal(deskSelection("#/experiments/runs/start"), null);
});
