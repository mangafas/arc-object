import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { BACKGROUND_CONTEXT } from "@earendil-works/chord/context";
import { fauxAssistantMessage, fauxToolCall, type Message } from "@earendil-works/pi-ai";
import { MemoryStorage, ProviderDoc } from "@earendil-works/pi-durable";
import { ask } from "../src/core/ask.ts";
import { HOME_ARC } from "../src/core/home.ts";
import { type Opened, openArc } from "../src/harness/open.ts";
import { WorkingSet } from "../src/harness/working-set.ts";
import { calls, fauxModels, sectionsOf, textOf } from "./faux.ts";
import { A, B, type Fixture, fixture } from "./fixture.ts";

const context = BACKGROUND_CONTEXT;
let f: Fixture;
let opened: Opened | undefined;
beforeEach(() => {
	f = fixture();
});
afterEach(async () => {
	await opened?.close();
	opened = undefined;
	f.close();
});

const toolResults = (messages: Message[]) => messages.filter((m) => m.role === "toolResult").map(textOf);
const say = async (content: string) => (await opened!.root.submit({ type: "input", content }, context)).wait(context);
const conversationArc = async () => (await opened!.harness.snapshot(ProviderDoc, opened!.root.id, context))!.sessionId;

describe("conversation = session", () => {
	test("a conversation is an arc, and its asks are linked `during` it", async () => {
		const { faux, models, agent, reply } = fauxModels();
		opened = await openArc({ world: f.world, storage: new MemoryStorage(), models, agent, codemode: false, hold: [A] });
		const arc = await conversationArc();
		assert.deepEqual(f.world.home.get(arc), { id: arc, keys: ["asked"] });
		faux.setResponses([reply(calls(fauxToolCall("arc_ask", { arc: A, key: "provider" }))), reply(fauxAssistantMessage("codex"))]);
		await say("which provider?");
		const asked = ask(f.world, arc, "asked").value as string[];
		assert.equal(asked.length, 1);
		const receipt = f.world.receipts.get(asked[0])!;
		assert.equal(receipt.key, "provider");
		assert.ok(receipt.askId?.startsWith(`${arc}:`));
		assert.deepEqual(ask(f.world, asked[0], "during").value, [arc]);
	});

	test("a fork is a new arc, linked `forkOf` the conversation it came from", async () => {
		const { faux, models, agent, reply } = fauxModels();
		opened = await openArc({ world: f.world, storage: new MemoryStorage(), models, agent, codemode: false });
		faux.setResponses([reply(fauxAssistantMessage("hi"))]);
		await say("hello");
		const parent = await conversationArc();
		const at = (await opened.root.context(context)).entries.at(-1)!.id;
		const fork = await opened.root.fork(at, { ownership: { kind: "ownerless" } }, context);
		const child = (await opened.harness.snapshot(ProviderDoc, fork.id, context))!.sessionId;
		assert.notEqual(child, parent);
		assert.deepEqual(f.world.home.get(child)!.keys, ["asked", "forkOf"]);
		assert.deepEqual(ask(f.world, child, "forkOf").value, [parent]);
	});
});

describe("the working set, rendered by delta", () => {
	test("H3 is the default: arcs with their keys, and a legend line per key", async () => {
		const { faux, models, agent, requests, reply } = fauxModels();
		opened = await openArc({ world: f.world, storage: new MemoryStorage(), models, agent, codemode: false, hold: [A] });
		faux.setResponses([reply(fauxAssistantMessage("ok"))]);
		await say("hi");
		const section = sectionsOf(requests[0]).working_set;
		assert.match(section, new RegExp(`^${A}: events provider textOf spread children parents ask nothing note`, "m"));
		assert.match(section, /^- events \(sqlite\): Events counted by kind\.$/m);
		assert.doesNotMatch(section, /More detail here/);
	});

	test("a hold arrives in the tool result; the section catches up only after a compaction", async () => {
		const { faux, models, agent, requests, reply } = fauxModels();
		opened = await openArc({
			world: f.world,
			storage: new MemoryStorage(),
			models,
			agent,
			codemode: false,
			hold: [A],
			harness: { settings: { compaction: { keepRecentTokens: 0 } } },
		});
		faux.setResponses([reply(calls(fauxToolCall("arc_hold", { ids: [B, HOME_ARC, "nowhere"] }))), reply(fauxAssistantMessage("held")), reply(fauxAssistantMessage("still"))]);
		await say("hold b and home");
		await say("anything else?");

		const held = toolResults(requests[1])[0];
		assert.match(held, /^holding 3/);
		assert.match(held, new RegExp(`^${B}: `, "m"));
		assert.match(held, /^- find \(builtin\): /m, "a key not seen before is explained");
		assert.doesNotMatch(held, /^- events /m, "a key already in the section is not explained again");
		assert.match(held, /not arcs: nowhere/);

		const sectionNow = sectionsOf(requests[2]).working_set;
		assert.doesNotMatch(sectionNow, new RegExp(B), "the section still shows the set as first sent");
		assert.deepEqual(await opened.harness.snapshot(WorkingSet, opened.root.id, context), { ids: [A, B, HOME_ARC] });

		faux.setResponses([reply(fauxAssistantMessage("SUMMARY: held a, b and home.")), reply(fauxAssistantMessage("after"))]);
		const task = await opened.root.compact(undefined, context);
		const { outcome } = (await opened.harness.waitForTask(task, context)).state;
		assert.equal(outcome.status, "completed");
		const placed = outcome.status === "completed" ? outcome.result.submissionId : undefined;
		assert.ok(placed, "the compaction produced a summary");
		await (await opened.harness.submission(placed!, context))!.wait(context);
		const before = requests.length;
		await say("next");
		const after = sectionsOf(requests[before]).working_set;
		for (const id of [A, B, HOME_ARC]) assert.match(after, new RegExp(`^${id}: `, "m"), `${id} is in the section after the compaction`);
	});

	test("dropping an arc takes it out of the set", async () => {
		const { faux, models, agent, reply } = fauxModels();
		opened = await openArc({ world: f.world, storage: new MemoryStorage(), models, agent, codemode: false, hold: [A, B] });
		faux.setResponses([reply(calls(fauxToolCall("arc_drop", { ids: [A] }))), reply(fauxAssistantMessage("dropped"))]);
		await say("drop a");
		assert.deepEqual(await opened.harness.snapshot(WorkingSet, opened.root.id, context), { ids: [B] });
	});
});

describe("codemode", () => {
	test("the model is offered only codemode, and only what the script returns lands in the window", async () => {
		const { faux, models, agent, requests, reply } = fauxModels();
		opened = await openArc({ world: f.world, storage: new MemoryStorage(), models, agent, hold: [A, B] });
		const code = `
			let best = null;
			for (const arc of ${JSON.stringify([A, B])}) {
				const { value } = await tools.arc_ask({ arc, key: "events" });
				const total = value.reduce((n, r) => n + r.count, 0);
				if (!best || total > best.total) best = { arc, total };
			}
			const found = await tools.arc_ask({ arc: "home", key: "find", args: { query: "which harness" } });
			return "most=" + best.arc + " key=" + found.value[0].id;
		`;
		faux.setResponses([reply(calls(fauxToolCall("codemode", { code }))), reply(fauxAssistantMessage("done"))]);
		const settled = await say("which session has the most events, and which key says what harness made it?");
		assert.equal(settled.status, "done");
		assert.deepEqual((requests[0][0] as { toolsAdded: { name: string }[] }).toolsAdded.map((t) => t.name), ["codemode"]);
		const results = toolResults(requests[1]);
		assert.equal(results.length, 1);
		assert.match(results[0], new RegExp(`most=${A} key=provider`));
		assert.doesNotMatch(results[0], /"count"/, "the representations stayed in the script");
		const asked = ask(f.world, await conversationArc(), "asked").value as string[];
		assert.equal(asked.length, 3);
	});
});
