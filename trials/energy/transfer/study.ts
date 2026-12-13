import { readFileSync } from "node:fs";
import { fingerprint } from "../../../src/core/ask.ts";

export const arc = "energyTransfer";
export const revision = "95477d94f4e505ef99502e5e7e9721a5f5dee982b2c63b4045e27b51bd917158";
export const scorer = "sha256:2bde17e24f1ec7e61fce46cb536f7bebbdd7c8e692c08aa50028375ba8afdd7e";
const proposals = {
	revised: "6da23816c1b6cfd257f134192b855db4d58590929876f6de7286c93299a2d76c",
	broad: "4af10a9843995689b637f7f4da02eaa659fb0692849176f72b8465904a90b498",
	selective: "daef4b0d0ec887a03ff492b574de833b15b5cca59511913503bfd851b1b4a8a3",
};
export type Design = keyof typeof proposals;

function frozen(path: string, digest: string) {
	const text = readFileSync(new URL(path, import.meta.url), "utf8");
	if (fingerprint(text) !== "sha256:" + digest) throw new Error("Changed study input: " + path);
	return text;
}

export function universe(design: Design) {
	const draft = JSON.parse(frozen(design + ".json", proposals[design]));
	const desk = JSON.parse(frozen("../desk.json", "78514ce76ce0d515f0334c22c056e622c3f459595ae9c10d5b7f1922830af210"));
	const adapter = desk.views.energyBook.source.replace("def energyBook(", "def book(")
		.replace("return json.loads(completed.stdout)", 'return json.loads(completed.stdout)["result"]');
	for (const key of Object.keys(draft.views)) draft.views[key].source = adapter + "\n" + draft.views[key].source;
	return JSON.stringify(draft);
}

export const firstStudy = {
	arc, revision, number: 1, questions: ["gas", "limits", "volatility"], designs: ["broad", "selective"],
	plan: "plan.md", digest: "918959da394e1332968b4d0fff6db7ff79dbac16a96614592ea7a9eb255bcbcf",
} as const;
export const followup = {
	arc: "energyTransfer2", revision: "1f172c61c9e6a4095833339f797f16216f62fe89aa76e127235f28156e5329ef",
	number: 2, questions: ["daily", "maturity", "translation"], designs: ["selective", "revised"],
	plan: "plan2.md", digest: "ec6a51275733ff6604eed9908ae69df0d860976076c06fa44b2bc2f2f962d047",
} as const;

export function schedule(study: typeof firstStudy | typeof followup = firstStudy) {
	frozen(study.plan, study.digest);
	const first = study.questions.flatMap((question, index) => {
		const designs = [...study.designs];
		if (index % 2) designs.reverse();
		return designs.map(universe => ({ question, universe }));
	});
	return [first, [...first].reverse()].flatMap((cells, i) => cells.map(({question, universe}) => ({
		action:"evaluate", arc:study.arc, id:`transfer-${study.number}-${question}-${universe}-${i+1}`,
		revision:study.revision, question, universe, handleForm:"H3",
	})));
}
