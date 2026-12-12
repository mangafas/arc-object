// Links contain only a public arc id. Private filters and preview choices stay in history.
function deskLocation(state) {
	const arc = state.view === "run" ? "trial." + state.operation : state.arc;
	return arc ? "#/desk/" + encodeURIComponent(arc) : "#/desk";
}

function deskSelection(hash) {
	if (!hash || hash === "#/desk") return {};
	const match = hash.replaceAll("%3A", ":").match(/^#\/desk\/([A-Za-z0-9_.:-]+)$/);
	if (!match) return null;
	const arc = match[1];
	return arc.startsWith("trial.") ? {view:"run", operation:arc.slice(6)} : {arc};
}

// History holds the investigation, never an instruction to execute it.
async function showDesk(parent, state, prior = {}) {
	const root = document.createElement("div");
	parent.replaceChildren(root);
	const has = key => overviewData.keys.some(k => k.key === key && k.listedBy && k.type === "code");
	const work = has("localRun");
	const {view = "story", args = {}} = state;
	root.innerHTML = `
		<nav aria-label="Eval Desk">
			<button class="brand" data-go="home">
				<svg aria-hidden="true" width="25" height="25" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="3.5">
					<path d="M3 23V17A14 14 0 0 1 17 3H23M10 23V17A7 7 0 0 1 17 10H23M17 23V17H23"/>
				</svg>Eval Desk
			</button>
			<button data-go="catalog">Experiments</button>
			${work ? '<button data-go="history">Run history</button><button class="ghost" data-go="new">+ New local run</button>' : ""}
		</nav>
		<main><p role="status">${state.id ? "Reading the recorded answer…" : "Loading results…"}</p></main>`;
	const page = $("main", root);
	const save = () => history.replaceState({desk: state}, "", deskLocation(state));
	const visit = (next, cache, replace) => {
		if (!root.isConnected) return;
		if (!replace) {
			state.focus = document.activeElement?.id;
			save();
			history.pushState({desk: next}, "", deskLocation(next));
		} else history.replaceState({desk: next}, "", deskLocation(next));
		showDesk(parent, next, cache);
	};
	const inspections = [];
	async function read(request) {
		let result;
		try {
			result = {request, ...await postAsk(request)};
		} catch (error) {
			result = {request, error: String(error)};
		}
		if (root.isConnected) inspections.push(result);
		return result;
	}
	const local = args => read({arc:"workbench", key:"localRun", args});
	const experiment = (arc, args = {}) => read({arc, key:"experiment", args});
	const arcView = arc => api("/api/arc/" + encodeURIComponent(arc)).catch(() => null);
	let data, subject, currentRun, cache = {};
	const commands = new Map();
	const action = (label, input, style = "primary", disabled = false) => {
		commands.set(input.action, input);
		return `<button class="${style}" data-run-action="${input.action}" ${disabled ? "disabled" : ""}>${esc(label)}</button>
			<div role="status" id="op-${input.action}"></div><div id="commands-${input.action}">${runCopy(input)}</div>`;
	};
	const home = '<button class="back" data-go="story">← Experiment overview</button>';
	const back = '<button class="back" data-go="back">← Back</button>';
	const bench = '<button class="back" data-go="history">← Run history</button>';
	// Only clicks on these controls may send a command. Replays keep their operation id.
	root.addEventListener("click", async e => {
		const b = e.target.closest("button");
		if (!b) return;
		const {go, run, open, attempt, scope, match} = b.dataset;
		const command = commands.get(b.dataset.runAction);
		if (command) {
			const disable = value => root.querySelectorAll("[data-run-action]").forEach(el => el.disabled = value);
			disable(true);
			$("#op-" + command.action, root).textContent = "Submitting…";
			let result;
			try { result = await postRun(command); } catch (error) { result = {error:String(error)}; }
			if (!root.isConnected) return;
			if (result.error && !result.id) {
				$("#op-" + command.action, root).textContent = result.error + " Check run history before trying again.";
				disable(false);
			} else visit({view:"run", operation:command.id}, {}, true);
		} else if (run) visit({view:"run", operation:run});
		else if (open) visit({arc:open});
		else if (go === "back") history.back();
		else if (go === "home") visit({});
		else if (go === "new") visit({view:"new", operation:crypto.randomUUID()});
		else if (go === "history" || go === "catalog") visit({view:go});
		else if (go === "refresh") visit({...state, focus:b.id}, {}, true);
		else if (go === "rescore") visit({view:go, arc:state.arc, id:state.id, operation:crypto.randomUUID()}, cache);
		else if (go) visit({view:go, arc:state.arc}, view === "compare" ? {} : cache);
		else if (attempt) visit({arc:state.arc, args, view, id:attempt}, cache, !!state.id);
		else if (match) visit({arc:state.arc, args, view, id:state.id, match}, cache);
		else if (scope) compare(scope === "reset" ? {query:"", scope:"all"} : {scope}, b.id);
	});
	function compare(change, focus) {
		visit({arc:state.arc, view:"compare", args:{left:data.left, right:data.right, scope:data.scope, ...args, ...change}, focus});
	}

	async function render() {
		if (view === "new" || view === "history") {
			const result = await local({});
			if (!result.value?.preview) return bench + failure(result);
			const {runs, preview} = result.value;
			if (view === "history") return `<h1>Run history</h1>${historyRows(runs)}`;
			return back + previewRun(preview) + action("Start local run", {action:"start", id:state.operation}, "primary", !!preview.missing?.length);
		}
		if (view === "run") {
			const result = prior.run ?? await local({id:state.operation});
			if (prior.run) inspections.push(result);
			const r = result.value;
			if (!r?.id) return bench + failure(result);
			currentRun = r;
			subject = "trial." + r.id;
			return bench + runResult(r, action);
		}

		const count = overviewData.keys.find(k => k.key === "experiment")?.listedBy;
		const discover = homeFind(count > 20 ? {key:"experiment", limit:count} : {key:"experiment"});
		const landing = view === "story" && !state.id;
		const [found, historyResult] = await Promise.all([
			prior.found ?? read(discover),
			work && (landing || view === "catalog") ? local({}) : null,
		]);
		if (!root.isConnected) return;
		if (prior.found) inspections.push(found);
		const ids = found.value;
		if (!Array.isArray(ids) || !ids.length) return failure(found);
		const runs = historyResult?.value?.runs ?? [];
		const active = runs.filter(r => "trial." + r.id !== state.arc && ["running","accepted","interrupted","unknown","failed"].includes(r.state));
		const available = ids.filter(id => !runs.some(r => "trial." + r.id === id));
		const issues = historyResult && !historyResult.value?.runs ? '<p role="alert">Run history unavailable</p>' : "";
		if (view === "catalog") {
			const studies = await Promise.all(available.map(arc => experiment(arc)));
			return `<h1>Experiments</h1>${studies.map(study => {
				const d = study.value;
				return `<section class="entry"><button data-open="${esc(study.request.arc)}">${esc(d?.question || d?.title || study.request.arc)} →</button>
					${d?.totals ? meta(d) + deskViews.outcome(d) : failure(study)}</section>`;
			}).join("")}${issues}${runs.length ? `<h2>Local work</h2>${historyRows(runs)}` : ""}`;
		}
		const arc = state.arc ?? available[0] ?? ids[0];
		subject = state.arc = arc;
		const [study, info] = await Promise.all([
			prior.study ?? experiment(arc, args), prior.info ?? arcView(arc),
		]);
		if (!root.isConnected) return;
		if (prior.study) inspections.push(study);
		data = study.value;
		if (data?.status !== "ok" || !data.totals) return failure(study);
		if (data.kind !== "local") cache = {found, study, info};
		const guide = info?.keys?.some(k => k.key === "spikeGuide" && k.type === "markdown");
		if (state.id) {
			const chosen = [state.id, state.match].filter(Boolean);
			const results = await Promise.all(chosen.map(id => {
				if (prior.observation?.request.args.id === id) {
					inspections.push(prior.observation);
					return prior.observation;
				}
				return read({arc, key:"observation", args:{id}});
			}));
			if (!root.isConnected) return;
			cache.observation = results[0];
			const o = results[0].value;
			const problem = r => {
				if (r.value?.status !== "ok" || !r.value.item) return failure(r, "Answer unavailable");
				if (data.snapshot && r.value.snapshot !== data.snapshot) return '<p role="alert">The results changed. Refresh before comparing answers.</p>';
				return "";
			};
			if (problem(results[0])) return back + problem(results[0]);
			if (view === "rescore") return back + rescore(o) + action("Save new judgement",
				{action:"rescore", id:state.operation, attempt:state.id}, "primary", !o.trace?.scorer?.available);
			const second = results[1];
			return answerPage(data, o, view, work, second && (problem(second) || second.value));
		}
		if (view === "compare") return home + comparison(data, args, guide);
		if (view === "misses" || view === "all") return home + questions(data, view);
		const run = runs.find(r => "trial." + r.id === arc);
		const others = available.filter(id => id !== arc);
		const links = await Promise.all(others.map(id => experiment(id)));
		return story(data) + (run ? runLink(run.id, "Run status and history →") : "")
			+ issues + (active.length ? `<section class="follow"><h2>Runs to review</h2>${historyRows(active)}</section>` : "")
			+ (links.length ? `<section class="follow"><h2>Other experiments</h2>${links.map(r =>
				`<button data-open="${esc(r.request.arc)}">${esc(r.value?.question || r.value?.title || r.request.arc)} →</button>`).join("")}</section>` : "");
	}
	let html;
	try { html = await render(); }
	catch (error) { html = failure({error:String(error)}); }
	if (!root.isConnected) return;
	save();
	page.innerHTML = `${html}<footer>
		<details><summary>Inspection receipts &amp; requests</summary>${inspections.reverse().map(binding).join("")}</details>
		${subject ? arcLink(subject, "All keys ↗") : ""}<a href="#/">Arc browser ↗</a>
	</footer>`;
	const pause = $("#pause", page);
	if (pause) pause.onchange = () => {
		const command = commands.get("start");
		command.pauseAfterOne = pause.checked;
		$("#commands-start", page).innerHTML = runCopy(command);
	};
	const guide = $("#guide", page);
	if (guide) guide.addEventListener("toggle", async () => {
		if (!guide.open || guide.querySelector("div")) return;
		const target = document.createElement("div");
		guide.append(target);
		target.textContent = "Reading guide…";
		const r = await read({arc:state.arc, key:"spikeGuide", args:{}});
		target.innerHTML = `<p>${esc(r.value || r.receipt?.error || r.error || "Guide unavailable")}</p>${binding(r)}`;
	});
	for (const s of page.querySelectorAll("select[data-side]")) s.onchange = () => compare({[s.id]:s.value}, s.id);
	const form = $("#filter", page);
	if (form) form.onsubmit = e => {
		e.preventDefault();
		compare({query:$("#query", page).value.trim()}, "query");
	};
	const sections = [...page.querySelectorAll("details")];
	const track = new MutationObserver(() => {
		if (!root.isConnected) return;
		state.expanded = sections.flatMap((s, n) => s.open ? [n] : []);
		save();
	});
	sections.forEach((d, i) => {
		if (state.expanded?.includes(i)) d.open = true;
		track.observe(d, {attributeFilter:["open"]});
	});
	const heading = $("h1", page);
	if (heading) heading.tabIndex = -1;
	for (const [i,b] of [...root.querySelectorAll("button")].entries()) b.id ||= "desk-action-" + i;
	window.scrollTo(0,0);
	(document.getElementById(state.focus) ?? heading)?.focus();
	if (currentRun && ["accepted","running","interrupted","unknown"].includes(currentRun.state)) {
		// Keep a paused tab in sync with other clients. Repaint only on change.
		const active = !!$("#poll", page);
		let checks = 0;
		const check = async () => {
			if (!root.isConnected || $("[data-run-action]:disabled", page)) return;
			if (document.hidden) {
				document.addEventListener("visibilitychange", check, {once:true});
				return;
			}
			const result = await local({id:state.operation});
			if (!root.isConnected || $("[data-run-action]:disabled", page)) return;
			if (result.value?.snapshot !== currentRun.snapshot)
				return visit(state, {run:result}, true);
			if (active || ++checks < 12) setTimeout(check, active ? 1700 : 5000);
			else window.addEventListener("focus", check, {once:true});
		};
		setTimeout(check, 1700);
	}
}

function binding({request, receipt}) {
	return `<div class="binding">
		<b>${esc(request.key)}</b>${receipt ? arcLink(receipt.id) : "No receipt"}
		${request.key === "find" ? "" : arcLink(request.key, "Source & meaning")}
		${requestCopy(request)}
	</div>`;
}

function failure({error, receipt, value}, title = "Results unavailable") {
	return `<h1>${title}</h1><p role="alert">${esc(error ?? receipt?.error ?? value?.status ?? receipt?.status ?? "No data")}</p>
		${list(value?.issues)}<button data-go="home">Return to experiments</button>`;
}

function timestamp(at) {
	const date = new Date(at);
	return at && Number.isFinite(+date) ? date.toLocaleString("en-GB", {dateStyle:"medium", timeStyle:"medium", timeZone:"UTC"}) + " UTC" : "Time unknown";
}

function list(values = []) {
	return values?.length ? `<ul>${values.map(v => `<li>${esc(v)}</li>`).join("")}</ul>` : "";
}

function block(title, html) {
	return `<details><summary>${esc(title)}</summary>${html}</details>`;
}

function raw(value) {
	return `<pre>${esc(JSON.stringify(value, null, 2))}</pre>`;
}

function meta(d) {
	const name = {historical:"Historical experiment", local:"Local scripted run", study:"Desk evaluation"}[d.kind] || "Experiment";
	return `<p class="meta">${esc(name)} · ${esc(d.state)} · ${timestamp(d.at)}${d.kind === "study" && d.version ? " · " + esc(d.version) : ""}</p>`;
}

function story(d) {
	const {totals:t, conditions} = d;
	const study = d.kind === "study";
	const n = t.missedQuestions;
	const miss = t.failed && conditions.find(c => c.failed === t.failed);
	const bar = !study && t.scheduled ? `<div class="bar" aria-hidden="true"><i style="flex:${Number(t.correct)}"></i>
		<i style="flex:${Number(t.failed)}"></i><i style="flex:${t.scheduled - t.attempted}"></i></div>` : "";
	const notes = miss && conditions.length > 1 ? `<p class="finding"><b>${t.failed === 1 ? "One condition accounted for the only miss." : "Every miss came from one condition."}</b>
		${esc(miss.description || miss.label)}</p>` : "";
	const actions = t.questions ? `<div class="actions">
		${n ? `<button class="primary" data-go="misses">See the ${n === 1 ? "missed question" : esc(n) + " questions"} →</button>` : ""}
		<button class="${n ? "" : "primary"}" data-go="all">All ${esc(t.questions)} ${t.questions === 1 ? "question" : "questions"}</button>
		${conditions.length > 1 ? '<button data-go="compare">Compare conditions</button>' : ""}</div>` : "<p>No questions recorded.</p>";
	return `<article class="story">${meta(d)}
		<h1>${esc(d.question || d.title)}</h1><p class="intro">${esc(d.explanation)}</p>
		${deskViews.outcome(d)}${bar}${notes}
		${study ? findings(d) : actions}
		${block("Experiment details", `<p>${esc(d.title)} · ${esc(d.models?.join(", "))}</p>
			${conditions.map(c => `<p><b>${esc(c.label)}</b> (${esc(c.name)})<br>${esc(c.description)}</p>`).join("")}
			<p>Snapshot <code>${esc(d.snapshot)}</code></p>`)}
	</article>`;
}

function findings(d) {
	const checks = d.questions.flatMap(q => q.groups.flatMap(g => g.attempts.map(a => ({a, g, q}))));
	checks.sort((a,b) => Number(a.a?.status === "pass") - Number(b.a?.status === "pass"));
	return `<h2>Findings</h2>${checks.map(({a,g,q}) =>
		`<div class="entry"><b>${esc(g.name)} · ${esc(deskViews.status(a?.status ?? "missing", d.kind))}</b><br>
		${a ? `<button data-attempt="${esc(a.id)}">${esc(q.question)} →</button>` : esc(q.question)}</div>`
	).join("") || "No findings recorded."}`;
}

function questions(d, view) {
	const rows = d.questions.filter(q => view === "all" || q.failed);
	return `<h1>${view === "all" ? "All questions" : "Which questions had misses?"}</h1>
		<p>Across all ${esc(d.conditions.length)} conditions · ${esc(rows.length)} of ${esc(d.totals.questions)} questions</p>
		${rows.map(q => {
			const attempts = q.groups.flatMap(g => g.attempts).filter(Boolean);
			const a = attempts.find(x => x.correct === false || x.status === "error") ?? attempts[0];
			return `<div class="entry">
				${a ? `<button data-attempt="${esc(a.id)}">${esc(q.question)} →</button>` : esc(q.question)}
				<div class="note">${a ? `${esc(q.failed)} ${q.failed === 1 ? "miss" : "misses"} in ${esc(q.attempted)} attempts` : "No answer recorded"}</div>
			</div>`;
		}).join("")}`;
}

function repeats(d, groups, task, selected) {
	return groups.filter(Boolean).map(g => {
		const label = d.conditions.find(c => c.name === g.name)?.label ?? g.name;
		return `<div class="repeats"><b>${esc(label)}</b><div>
			${g.attempts.map((a, i) => {
				if (!a) return `<span>Missing record · ${i+1}</span>`;
				const status = deskViews.status(a.status, d.kind);
				return `<button data-attempt="${esc(a.id)}" data-status="${esc(a.status)}" ${a.id === selected ? 'aria-current="true"' : ""}
					aria-label="${esc(task + " · " + label + " · repeat " + a.run + " · " + status)}">${esc(a.run)}. ${esc(status)}</button>`;
			}).join("")}
		</div></div>`;
	}).join("");
}

function answerPage(d, o, view, work, second) {
	const record = o.item.record;
	const q = d.questions.find(q => q.task === record.task);
	const groups = (q?.groups ?? []).filter(g => view !== "compare" || [d.left,d.right].includes(g.name));
	const match = groups.flatMap(g => g.attempts).find(a => a?.correct && a.id !== o.item.id);
	const study = d.kind === "study";
	const backLabel = second ? "Back to answer" : study ? "Back to findings" : view === "compare" ? "Back to comparison" : "Back to questions";
	const paired = second && typeof second !== "string";
	const evidence = result => `<section data-for="${esc(result.item.id)}">${paired ? `<h3>${esc(result.condition.label)} · Repeat ${esc(result.item.record.run)}</h3>` : ""}
		${deskViews.evidence(result)}</section>`;
	return `<button class="back" data-go="back">← ${backLabel}</button>
		${study ? meta(d) : ""}<h1 class="prompt">${esc(o.question)}</h1>
		<div class="${second ? "columns" : ""}">${deskViews.answer(o)}${paired ? deskViews.answer(second) : second || ""}</div>
		${paired ? '<p>These answers come from the same question. A difference alone cannot tell us why one missed.</p>' : ""}
		<div class="actions">
			${!second && !record.correct && match ? `<button class="primary" data-match="${esc(match.id)}">Compare with a match →</button>` : ""}
			${work && d.kind === "historical" ? '<button data-go="rescore">Check saved answer again</button><span class="note">Saves a separate judgement · No model call</span>' : ""}
		</div>
		${study ? "" : block("Other attempts on this question", repeats(d, groups, record.task, o.item.id))}
		<div class="sources">${evidence(o)}${paired ? evidence(second) : ""}</div>`;
}

function comparison(d, args, guide) {
	const {pairTotals:t, conditions, rows} = d;
	const pair = ["left","right"].filter(side => d[side]).map(side => conditions.find(c => c.name === d[side]));
	const selectors = pair.map((c, i) => {
		const side = i ? "right" : "left";
		return `<section><select data-side id="${side}" aria-label="${i ? "Right" : "Left"} condition">
			${conditions.map(item => `<option value="${esc(item.name)}" ${item === c ? "selected" : pair.includes(item) ? "disabled" : ""}>${esc(item.label)}</option>`).join("")}
			</select>
			<p>${esc(c.description)}</p>
			<b>${esc(c.correct)} of ${esc(c.attempted)} attempts matched</b>
			${c.attempted < c.scheduled ? `<p>${esc(c.scheduled)} scheduled</p>` : ""}
		</section>`;
	}).join("");
	const number = v => v == null ? "Unavailable" : esc(v.toLocaleString("en-US"));
	const usage = [
		["Condition ID", c => esc(c.name)], ["Scheduled", c => number(c.scheduled)],
		["Misses", c => number(c.failed)], ["Ask errors", c => number(c.ask_errors)],
		["Input tokens", c => number(c.input)], ["Output tokens", c => number(c.output)],
		["Elapsed", c => c.wall_ms == null ? "Unavailable" : number(c.wall_ms / 1000) + " s"],
		["Estimated USD", c => c.estimated_usd == null ? "Unavailable" : "$" + esc(c.estimated_usd.toFixed(4))],
	];
	const repeated = d.questions.some(q => q.groups.some(g => g.attempts.length > 1));
	const scopes = [["failed","With misses"],["all","All questions"]];
	if (repeated) scopes.splice(1, 0, ["recurring","Recurring"]);
	return `<h1>Compare conditions</h1>
		<p>The two conditions below cover all ${esc(t.questions)} questions and ${esc(t.attempted)} recorded attempts.
		Filtering the list leaves these totals unchanged.</p>
		<div class="columns pair">${selectors}</div>
		${block("Usage, time and cost", `<table><thead><tr><th>All questions</th>${pair.map(c => `<th>${esc(c.label)}</th>`).join("")}</tr></thead>
			<tbody>${usage.map(([label,value]) => `<tr><th scope="row">${label}</th>${pair.map(c => `<td>${value(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>
			<p>Input includes cache reads and writes. Times sum recorded attempts. Estimates exclude unknown retries. Tool errors can occur on matching answers.</p>`)}
		${guide ? '<details id="guide"><summary>Condition guide</summary></details>' : ""}
		<h2>Questions in this pair</h2>
		<div class="tools"><div class="filters">${scopes.map(([key,label]) =>
			`<button id="scope-${key}" data-scope="${key}" aria-pressed="${d.scope === key}">${label}</button>`).join("")}</div>
			<form id="filter" role="search"><input id="query" type="search" placeholder="Question, model or ID" aria-label="Question, model or ID" value="${esc(args.query)}"><button>Search</button></form>
		</div>
		<p class="note" role="status">Showing ${rows.length} of ${esc(t.questions)} questions.${repeated ? " Recurring means every scheduled repeat missed in at least one condition." : ""}</p>
		${rows.length && rows.length < t.questions ? `<section class="subset">
			<h3>Matches in the ${rows.length === 1 ? "visible question" : rows.length + " visible questions"}</h3>
			${d.visible.map(c => `<p>${esc(conditions.find(item => item.name === c.name).label)} · <b>${esc(c.correct)} of ${esc(c.attempted)} attempts</b>${c.scheduled !== c.attempted ? " · " + esc(c.scheduled) + " scheduled" : ""}</p>`).join("")}
		</section>` : ""}
		${rows.map(row => `<section class="entry"><h3>${esc(row.question)}</h3>${repeats(d,[row.left,row.right],row.task)}</section>`).join("")
			|| '<p>No matching questions. <button data-scope="reset">Show all questions</button></p>'}`;
}

function previewRun(p) {
	const count = p.tasks.length * p.conditions.length * p.repetitions;
	return `<h1>Review a new local run</h1>
		<p class="intro">${esc(p.question)}</p>
		<p><b>Scripted provider · $${esc(p.maxSpend)} maximum spend.</b> This checks the desk, not model performance.</p>
		${list(p.differences)}
		<h2>${count} planned attempts</h2>
		${list(p.tasks.map(t => t.question))}
		${p.conditions.map(name => `<p><b>${esc(name)}</b> · ${esc(p.conditionDescriptions?.[name])}</p>`).join("")}
		<p>${esc(p.repetitions)} per question and condition · Up to ${esc(p.maxCalls)} calls · ${esc(p.timeoutMs)} ms timeout · ${esc(p.retries)} retries</p>
		<h3>Saved as a separate run</h3>${list(p.saved)}
		${block("Versions and inputs", raw(p))}
		${p.missing?.length ? '<p role="alert">Missing prerequisites</p>' + list(p.missing) : ""}
		<label class="pause"><input type="checkbox" id="pause"> Pause after one attempt so I can resume later</label>`;
}

function rescore(o) {
	return `<h1>Check the saved answer again</h1><p>${esc(o.question)}</p>
		${deskViews.answer(o)}
		<p>Save a separate judgement with the original scoring rule. The original answer and score stay intact.</p>
		<p><b>No new attempt · 0 provider calls · $0</b></p>
		<p>${esc(o.trace.scorer.method)}</p>
		${o.trace.scorer.available ? "" : '<p role="alert">The verified scorer is unavailable.</p>'}`;
}

function runLink(id, label) {
	return `<button data-run="${esc(id)}">${esc(label)}</button>`;
}

function historyRows(runs) {
	return runs.map(r => `<div class="entry">
		${runLink(r.id, (r.kind === "rescore" ? "Saved answer check" : "Local scripted run") + " · " + r.state + " →")}
		<div class="note">${timestamp(r.at)} · ${esc(r.completed)} of ${esc(r.scheduled)} finished · ${esc(r.errors)} execution ${r.errors === 1 ? "error" : "errors"}</div>
		${block("Operation ID", "<code>" + esc(r.id) + "</code>")}</div>`).join("") || "<p>No local runs yet.</p>";
}

function runResult(r, action) {
	const {id, state, judgement:j} = r;
	const running = state === "accepted" || state === "running";
	const rescore = r.kind === "rescore";
	const verdict = v => v ? "Matched" : "Missed";
	const pending = r.scheduled - r.completed;
	const control = (label, actionName, style) => action(label, {action:actionName, id}, style);
	return `<h1>${rescore ? "Saved answer check" : "Local scripted run"} · ${esc(state)}</h1>
		<p class="intro" role="status">${esc(r.completed)} of ${esc(r.scheduled)} ${rescore ? "check" : "attempts"} finished ·
			${esc(r.calls ?? "Unknown")} ${rescore ? "provider" : "local script"} ${r.calls === 1 ? "call" : "calls"} · $${esc(r.plan?.maxSpend)} maximum spend</p>
		${running ? '<p id="poll">Checking progress automatically. You can leave and return from Run history.</p>' : ""}
		${r.error || r.errors ? `<p role="alert">${esc(r.error || r.errors + " execution errors")}</p>` : ""}
		${state === "failed" && pending ? `<p>${pending} unfinished. Start a separate run to try again.</p>` : ""}
		${state === "cancelled" ? `<p>Cancelled with ${pending} unfinished. Saved results are preserved.</p>` : ""}
		${state === "unknown" ? `<p role="alert">One call has an unknown outcome. Check the local provider log before continuing. This does not call the provider.</p>
			${control("Reconcile with provider log", "reconcile")}` : ""}
		${state === "interrupted" ? `<p>Resume the ${pending} remaining attempts with the local script. Finished attempts stay intact.</p>
			${control("Resume run","resume")}` : ""}
		${running || state === "interrupted" ? (r.cancelRequested ? "Cancellation requested." :
			block("Stop this run", `<p>Cancel the remaining attempts permanently. Completed results stay available.</p>${control("Cancel remaining attempts","cancel","ghost")}`)) : ""}
		${j ? `<h2>${j.changed ? "The judgement changed" : "The judgement stayed the same"}</h2>
			<p>Expected <b>${esc(j.reference)}</b> · Saved answer <b>${esc(j.answer)}</b></p>
			<p>Original judgement · ${verdict(j.original)}<br>New judgement · ${verdict(j.updated)}</p>` : ""}
		${rescore ? "" : `<p>Scripted answers check the desk. They cannot tell us how a model performs.</p>
			<button class="${pending ? "" : "primary"}" data-open="${esc("trial." + id)}">Review answers and compare conditions →</button>`}
		<p><button id="refresh-run" data-go="refresh">Refresh status</button> · Checked ${esc(timestamp(Date.now()))}</p>
		${!rescore && r.completed ? block("Saved attempts · " + r.completed, r.attempts.filter(a => a.ended).map(a =>
			`<section class="entry"><b>${esc(a.question)} · ${esc(a.condition)}</b>
				<p>${esc(deskViews.status(a.status,"local"))} · ${esc(a.answer ?? a.error)} · Expected ${esc(a.reference)}</p>
				<p class="note">Finished ${timestamp(a.ended)} · <code>${esc(a.id)}</code></p></section>`).join("")) : ""}
		${block("Operation ID, plan and events", raw(r))}`;
}
