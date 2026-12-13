const experimentPages = {
	catalog:["#/experiments", "Model evals", "grid"],
	reviews:["#/experiments/reviews", "Desk reviews", "info"],
	history:["#/experiments/runs", "Run history", "history"],
};

// Only read-only selection arguments travel in the fragment. Pins and actions stay in history.
function deskLocation(state) {
	if (Object.hasOwn(experimentPages, state.view)) return experimentPages[state.view][0];
	const arc = state.view === "run" ? "trial." + state.operation : state.arc;
	if (!arc) return "#/desk";
	const path = "#/desk/" + encodeURIComponent(arc);
	return state.selection && (!state.view || state.view === "desk")
		? path + "?selection=" + encodeURIComponent(JSON.stringify(state.selection)) : path;
}

function deskSelection(hash) {
	for (const [view,[path]] of Object.entries(experimentPages)) if (hash === path) return {view};
	if (!hash || hash === "#/desk") return {};
	const [path, encoded] = hash.split("?selection=");
	const match = path.replaceAll("%3A", ":").match(/^#\/desk\/([A-Za-z0-9_.:-]+)$/);
	if (!match) return null;
	const arc = match[1];
	if (encoded !== undefined) {
		try {
			const selection = JSON.parse(decodeURIComponent(encoded));
			if (selection?.view !== "selection" || typeof selection.snapshot !== "string") return null;
			return {arc,selection,judge:selection.judge,columns:selection.columns,scope:selection.scope,query:selection.query,
				metric:selection.measures?.[0],basis:selection.basis,baseline:selection.baseline,challenger:selection.challenger};
		} catch { return null; }
	}
	return arc.startsWith("trial.") ? {view:"run", operation:arc.slice(6)} : {arc};
}

// History holds the investigation, never an instruction to execute it.
async function showDesk(parent, state, prior = {}) {
	const root = document.createElement("div");
	parent.replaceChildren(root);
	const has = key => overviewData.keys.some(k => k.key === key && k.listedBy && k.type === "code");
	const work = has("localRun");
	const historyEnabled = work || has("judgement");
	const {view = "desk"} = state;
	const library = Object.hasOwn(experimentPages,view);
	root.innerHTML = `
		<nav aria-label="Eval Desk">
			<button class="brand" aria-label="Eval Desk" data-go="home">
				<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
					<path d="M2 20V9h5v11zm7 0V3h5v17zm7 0V6h5v14z"/>
				</svg><span>Eval Desk</span>
			</button>
			${library ? '<span class="picker">Experiments</span>' :
				`<button class="picker" data-go="catalog" aria-label="Experiments"><span>Experiments</span> ${icon("down")}</button>`}
			<span class="spacer"></span>
			${historyEnabled && !library ? `<button data-go="history" aria-label="Run history">${icon("history")}<span>Run history</span></button>` : ""}
			${work ? `<button class="primary" data-go="new" aria-label="+ New local run">${icon("plus")}<span>New local run</span></button>` : ""}
		</nav>
		${library ? `<div class="tabs catalog-tabs">${Object.entries(experimentPages)
			.filter(([key]) => key !== "history" || historyEnabled)
			.map(([key,[path,label,image]]) => `<a href="${path}" data-page="${key}" ${key === view ? 'aria-current="page"' : ""}>${icon(image)}${label}</a>`).join("")}</div>` : ""}
		<main><p role="status">Loading results…</p></main>`;
	const page = $("main", root);
	const save = () => {
		if (root.isConnected) history.replaceState({desk: state}, "", deskLocation(state));
	};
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
		if (root.isConnected && !workspace && !page.querySelector("footer")) inspections.push(result);
		return result;
	}
	const local = args => read({arc:"workbench", key:"localRun", args});
	const experiment = (arc, args = {}) => read({arc, key:"experiment", args});
	const arcView = arc => api("/api/arc/" + encodeURIComponent(arc)).catch(() => null);
	let subject, currentRun, workspace, catalog;
	const commands = new Map();
	const action = (label, input, style = "primary", disabled = false) => {
		commands.set(input.action, input);
		return `<button class="${style}" data-run-action="${input.action}" ${disabled ? "disabled" : ""}>${esc(label)}</button>
			<div role="status" id="op-${input.action}"></div><div id="commands-${input.action}">${runCopy(input)}</div>`;
	};
	const back = '<button class="back" data-go="back">← Back</button>';
	const bench = '<button class="back" data-go="history">← Run history</button>';
	// Only clicks on these controls may send a command. Replays keep their operation id.
	root.addEventListener("click", async e => {
		const tab = e.target.closest("[data-page]");
		if (tab && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
			e.preventDefault();
			if (tab.dataset.page !== view) visit({view:tab.dataset.page, pins:state.pins}, {catalog});
			return;
		}
		const b = e.target.closest("button");
		if (!b) return;
		const {go, run, open} = b.dataset;
		if (b.dataset.slot) {
			b.disabled = true;
			b.textContent = "Running…";
			try {
				const result = await postRun({action:"evaluate",arc:b.dataset.evaluation,id:b.dataset.slot,grant:{maxSessions:1}});
				if (!root.isConnected) return;
				if (!result.id) throw new Error(result.error);
				visit(state, {}, true);
			} catch (error) {
				b.textContent = String(error);
				b.disabled = false;
			}
			return;
		}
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
			} else visit({view:"run", operation:command.id, pins:state.pins}, {}, true);
		} else if (run) visit({view:"run", operation:run, pins:state.pins});
		else if (open) {
			const next = {arc:open, pins:state.pins};
			if (b.dataset.attemptId) next.id = b.dataset.attemptId;
			if (b.dataset.filter) next.scope = b.dataset.filter;
			if (b.dataset.task) {
				next.id = b.dataset.first || null;
				next.jump = b.dataset.task;
			}
			if (b.dataset.column) {
				next.columns = [b.dataset.column];
				if (!matchMedia("(max-width: 760px)").matches) next.id = b.dataset.first || null;
			}
			visit(next);
		}
		else if (go === "refresh-selection") {
			visit({...state, pins:[], id:null, selection:{...state.selection,snapshot:b.dataset.snapshot}}, {}, true);
		}
		else if (go === "back") history.back();
		else if (go === "home") visit({});
		else if (go === "new") visit({view:"new", operation:crypto.randomUUID(), pins:state.pins});
		else if (go === "history" || go === "catalog") {
			const target = go === "catalog" && workspace?.data.kind === "study" ? "reviews" : go;
			visit({view:target, pins:state.pins});
		}
		else if (go === "refresh") visit({...state, focus:b.id}, {}, true);

	});

	async function render() {
		if (view === "new" || view === "history") {
			const result = work ? await local({}) : {value:{preview:{},runs:[]}};
			if (!result.value?.preview) return bench + failure(result);
			const {runs, preview} = result.value;
			if (view === "history") {
				const found = await read(homeFind({key:"experiment",limit:10000}));
				await Promise.all(found.value.map(async arc => {
					const js = await read({arc,key:"judgement",args:{view:"history"}});
					for (const j of js.value || []) runs.push({...j,kind:"judgement"});
					if (arc.startsWith("trial.") || !has("evaluationRun")) return;
					const info = await arcView(arc);
					if (!info?.keys?.some(k=>k.key==="evaluationRun")) return;
					const saved = await read({arc,key:"evaluationRun",args:{view:"list"}});
					for (const r of saved.value || []) runs.push({...r,arc,attempt:r.id,kind:"evaluation"});
				}));
				return historyRows(runs.sort((a,b)=>(b.at||"").localeCompare(a.at||"")),state.runFilter);
			}
			return back + previewRun(preview) + action("Start local run", {action:"evaluate", arc:"workbench", id:state.operation, grant:{maxCalls:preview.maxCalls,timeoutMs:preview.timeoutMs}}, "primary", !!preview.missing?.length);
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

		if (library && prior.catalog && (view !== "catalog" || prior.catalog.withRuns)) {
			catalog = prior.catalog;
			inspections.push(...catalog.inspections);
			return experimentList(catalog.results, view === "reviews") + catalog.issues;
		}
		const count = overviewData.keys.find(k => k.key === "experiment")?.listedBy;
		const discover = homeFind(count > 20 ? {key:"experiment", limit:count} : {key:"experiment"});
		const [found, historyResult] = await Promise.all([read(discover), work ? local({}) : null]);
		if (!root.isConnected) return;
		const ids = found.value;
		if (!Array.isArray(ids) || !ids.length) return failure(found);
		const runs = historyResult?.value?.runs ?? [];
		const active = runs.filter(r => ["running","accepted","interrupted","unknown","failed"].includes(r.state));
		const available = ids.filter(id => !runs.some(r => "trial." + r.id === id));
		const issues = historyResult && !historyResult.value?.runs ? '<p role="alert">Run history unavailable</p>' : "";
		if (library) {
			const results = await Promise.all(available.map(arc => experiment(arc)));
			if (view === "catalog") await Promise.all(results.map(async ({value:d}) => {
				if (d?.kind !== "evaluation") return;
				const inspect = args => read({arc:d.arc, key:"evaluationRun", args});
				if (!(await inspect({})).value?.input) return;
				const [runs, schedule] = await Promise.all([inspect({view:"list"}), inspect({view:"schedule"})]);
				if (runs.value && schedule.value) {
					d.runs = runs.value;
					d.schedule = schedule.value;
				}
			}));
			catalog = {results, issues, withRuns:view === "catalog", inspections:inspections.slice()};
			return experimentList(results, view === "reviews") + issues;
		}
		const arc = state.arc ?? (available.includes("step4Spike") ? "step4Spike" : available[0]) ?? ids[0];
		subject = state.arc = arc;
		const [study, info] = await Promise.all([experiment(arc, {judge:state.judge,snapshot:state.selection?.snapshot}), arcView(arc)]);
		if (!root.isConnected) return;
		const data = study.value;
		if (data?.status === "stale") return `<p role="alert">Stale snapshot. The records changed.</p>
			<button data-go="refresh-selection" data-snapshot="${esc(data.snapshot)}">Refresh selection</button>`;
		if (data?.status !== "ok" || !data.totals) return failure(study);
		$(".picker span", root).textContent = data.title || arc;
		const picker = $(".picker", root);
		picker.classList.add("path");
		picker.title = data.evaluation.goal;
		picker.innerHTML = `<span data-evaluation="${esc(data.evaluation.title)}"><small>${esc(data.evaluation.goal)}</small><b>${esc(data.title || arc)}</b></span>${icon("down")}`;
		picker.insertAdjacentHTML("afterend", '<select class="task-picker" aria-label="Task"></select>');
		const guide = info?.keys?.some(k => k.key === "spikeGuide" && k.type === "markdown");
		const history = $('[data-go="history"]', root);
		if (history && active.length) history.append(" (" + active.length + ")");
		const refresh = changes => visit({...state,...changes,selection:undefined,live:undefined}, {}, true);
		workspace = {data, state, save, refresh, judging:info?.keys?.some(k=>k.key==="judgement"), guide, read, issues};
		return "";
	}
	let html;
	try { html = await render(); }
	catch (error) { html = failure({error:String(error)}); }
	if (!root.isConnected) return;
	save();
	const footer = `<footer>
		<details><summary>Inspection receipts &amp; requests</summary><div>${inspections.reverse().map(binding).join("")}</div></details>
		${subject ? arcLink(subject, "All keys ↗") : ""}<a href="#/">Arc browser ↗</a>
	</footer>`;
	if (workspace) {
		page.className = "workspace";
		page.innerHTML = `<div class="shell"></div>${footer}`;
		mountWorkspace(page, workspace);
		return;
	}
	page.innerHTML = `<div class="sheet${library ? " library" : ""}">${html}</div>${footer}`;
	if (view === "history") {
		for (const button of page.querySelectorAll("[data-kind-filter]")) button.onclick = () => {
			state.runFilter = button.dataset.kindFilter;
			for (const b of page.querySelectorAll("[data-kind-filter]")) b.setAttribute("aria-pressed",b === button);
			for (const row of page.querySelectorAll("[data-run-kind]")) {
				row.hidden = state.runFilter !== "all" && row.dataset.runKind !== state.runFilter;
			}
			save();
		};
	}
	const pause = $("#pause", page);
	if (pause) pause.onchange = () => {
		const command = commands.get("evaluate");
		command.grant.pauseAfterOne = pause.checked;
		$("#commands-evaluate", page).innerHTML = runCopy(command);
	};
	// Remember open sections by identity, so a reordered catalog reopens the same ones.
	const sections = [...page.querySelectorAll("details")];
	const keyOf = (d, n) => d.dataset.key ?? n;
	const track = new MutationObserver(() => {
		if (!root.isConnected) return;
		state.expanded = sections.flatMap((s, n) => s.open ? [keyOf(s, n)] : []);
		save();
	});
	sections.forEach((d, i) => {
		if (state.expanded) d.open = state.expanded.includes(keyOf(d, i));
		track.observe(d, {attributeFilter:["open"]});
	});
	const heading = $("h1", page);
	if (heading) heading.tabIndex = -1;
	for (const [i,b] of [...root.querySelectorAll("button")].entries()) b.id ||= "desk-action-" + i;
	window.scrollTo(0,0);
	(document.getElementById(state.focus) ?? heading)?.focus();
	if (currentRun && !currentRun.archived && ["accepted","running","interrupted","unknown"].includes(currentRun.state)) {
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

function runLink(id, label) {
	return `<button data-run="${esc(id)}">${esc(label)}</button>`;
}

function experimentList(results, reviews) {
	const valid = results.filter(r => r.value?.totals);
	const selected = valid.map(r => r.value).filter(d => (d.kind === "study") === reviews);
	selected.sort((a,b) => Date.parse(b.at) - Date.parse(a.at));
	const errors = results.filter(r => !r.value?.totals).map(r =>
		`<p role="alert">${esc(r.request.arc)} · ${esc(r.error || r.receipt?.error || r.value?.status || "Unavailable")}</p>`);
	const title = reviews ? "Desk reviews" : "Model evals";
	const groups = Map.groupBy(selected, d => d.evaluation.id);
	return `<h1>${title}</h1>
		${[...groups.values()].map(experiments => {
			const {title,goal} = experiments[0].evaluation;
			return `<details class="evaluation" data-key="${esc("evaluation:" + experiments[0].evaluation.id)}" open>
				<summary>${icon("down")}<span><b>${esc(title)}</b><strong>${esc(goal)}</strong></span>
					<small>${experiments.length} experiment${experiments.length === 1 ? "" : "s"}</small>
				</summary>
				<div>${experiments.map(reviews ? reviewEntry : modelEntry).join("")}</div>
			</details>`;
		}).join("")}
		${selected.length || errors.length ? "" : `<p class="meta">No ${title.toLowerCase()} in this home.</p>`}
		${errors.join("")}`;
}

function taskList(d) {
	const study = d.kind === "study";
	const tasks = d.questions.map(q => {
		const attempts = q.groups.flatMap(g => g.attempts).filter(Boolean);
		const first = attempts.find(a => study ? a.status !== "pass" : a.correct === false || a.status === "error") ?? attempts[0];
		const count = study ? attempts.filter(a => a.status !== "pass").length : q.failed;
		let status = first ? deskViews.status(first.status,d.kind) : "Missing";
		if (!study && count) status = count + (count === 1 ? " miss" : " misses");
		return `<button data-open="${esc(d.arc)}" data-task="${esc(q.task)}" data-first="${esc(first?.id)}">
			<code>${esc(q.task)}</code><span>${esc(q.question)}</span><small class="${count ? "loss" : ""}">${esc(status)}</small>
		</button>`;
	});
	return `<details class="task-list" data-key="${esc("tasks:" + d.arc)}"><summary>${icon("down")} Tasks <small>${tasks.length}</small></summary>
		<div>${tasks.join("")}</div></details>`;
}

function modelEntry(d) {
	const t = d.totals;
	const arc = esc(d.arc);
	const metrics = c => {
		const score = c.attempted ? (100 * c.correct / c.attempted).toFixed(1) : null;
		const time = c.wall_ms == null ? "—" : (c.wall_ms / 1000).toFixed(1) + " s";
		const cost = c.estimated_usd == null ? "—" : "$" + c.estimated_usd.toFixed(2);
		const matched = esc(c.correct) + " / " + esc(c.attempted);
		return `<td><span class="score-line">${score && c !== t ? `<i style="--score:${score}%"></i>` : ""}<span>${score ? score+"%" : "—"}</span></span>
				<small class="narrow">${matched}</small></td>
			<td class="wide">${matched}</td>
			<td class="${c.failed ? "loss" : ""}">${esc(c.failed)}</td>
			<td>${time}<small class="narrow">${cost}</small></td>
			<td class="wide">${cost}</td>`;
	};
	const conditions = d.conditions.map(c => {
		const attempts = d.questions.flatMap(q => q.groups.find(g => g.name === c.name)?.attempts ?? []).filter(Boolean);
		const first = attempts.find(a => a.correct === false || a.status === "error") ?? attempts[0];
		return `<tr><th scope="row">
			<button data-open="${arc}" data-column="${esc(c.name)}" data-first="${esc(first?.id)}" title="Open this condition">
				<code>${esc(c.name)}</code><span>${esc(c.label)}</span>
			</button></th>
			${metrics(c)}
		</tr>`;
	}).join("");
	return `<details class="catalog-entry experiment" data-key="${esc("experiment:" + d.arc)}" open>
		<summary>${icon("down")}<b>${esc(d.title)}</b><small>${d.questions.length} tasks</small></summary>
		<div class="catalog-heading">
			<div class="meta">${esc(d.models.join(", "))} · ${timestamp(d.at)}</div>
			<div class="catalog-actions">
				${t.missedQuestions ? `<button data-open="${arc}" data-filter="failed">Review misses (${esc(t.missedQuestions)} ${t.missedQuestions === 1 ? "question" : "questions"})</button>` : ""}
				<button class="open-result" data-open="${arc}">Open results →</button>
			</div>
		</div>
		${d.schedule ? scheduledRuns(d) : ""}
		${taskList(d)}
		<div class="catalog-scroll"><table class="data-table">
			<thead><tr><th>Condition</th><th>Accuracy<small class="narrow">Matched</small></th><th class="wide">Matched</th>
				<th>Misses</th><th>Time<small class="narrow">Est. cost</small></th><th class="wide">Est. cost</th></tr></thead>
			<tbody>${conditions}</tbody>
			<tfoot><tr><th>All conditions</th>${metrics(t)}</tr></tfoot>
		</table></div>
	</details>`;
}

function reviewEntry(d) {
	const checks = d.questions.flatMap(q => q.groups.flatMap(g => g.attempts));
	const review = checks.filter(a => a?.status !== "pass").length;
	return `<details class="catalog-entry experiment" data-key="${esc("experiment:" + d.arc)}" open>
		<summary>${icon("down")}<b>${esc(d.title)}</b><small>${d.questions.length} tasks</small></summary>
		<div class="catalog-heading">
			<div class="meta">${timestamp(d.at)} · <code>${esc(d.version || d.arc)}</code></div>
			<div class="catalog-actions">
				${review ? `<button data-open="${esc(d.arc)}" data-filter="review">Non-pass (${review})</button>` : ""}
				<button class="open-result" data-open="${esc(d.arc)}">All ${checks.length} checks →</button>
			</div>
		</div>
		<button class="review-question" data-open="${esc(d.arc)}">${esc(d.question)}</button>
		${d.outcome ? `<p>${esc(d.outcome)}</p>` : ""}
		${taskList(d)}
	</details>`;
}

function historyRows(runs, filter = "all") {
	const filters = [["all","All"],["local","Local runs"],["evaluation","Evaluations"],["judgement","Judgements"],["rescore","Archived rescores"]];
	if (!runs.some(r => r.kind === filter)) filter = "all";
	return `<h1>Run history</h1>
		${runs.length ? `<div class="filters">${filters.map(([key,label]) => {
			const count = key === "all" ? runs.length : runs.filter(r => r.kind === key).length;
			return `<button data-kind-filter="${key}" aria-pressed="${filter === key}" ${count ? "" : "disabled"}>${label} <span>${count}</span></button>`;
		}).join("")}</div>` : '<p class="meta">No runs or judgements yet.</p>'}
		${runs.map(r => {
			if (r.arc) return `<section class="catalog-entry" data-run-kind="${r.kind}" ${filter !== "all" && filter !== r.kind ? "hidden" : ""}>
				<div class="catalog-heading"><div><h2>${esc(r.arc)} · ${esc(r.judge || r.state)}</h2>
				<div class="meta">${timestamp(r.at)} · <code>${esc(r.id)}</code></div></div>
				<button data-open="${esc(r.arc)}" data-attempt-id="${esc(r.attempt)}">View attempt →</button></div></section>`;
			const check = r.kind === "rescore";
			return `<section class="catalog-entry" data-run-kind="${esc(r.kind)}" ${filter !== "all" && filter !== r.kind ? "hidden" : ""}>
				<div class="catalog-heading">
					<div><h2>${check ? "Rescore" : "Local scripted run"} <span class="run-state" data-state="${esc(r.state)}">${esc(r.state)}</span></h2>
					<div class="meta">${timestamp(r.at)} · ${esc(r.completed)} / ${esc(r.scheduled)} finished${r.errors ? " · "+esc(r.errors)+" errors" : ""}</div></div>
					<div class="catalog-actions">
						${!check && r.completed ? `<button data-open="trial.${esc(r.id)}">Open results</button>` : ""}
						${runLink(r.id, check && r.state === "completed" ? "View judgement →" : !r.archived && r.state === "interrupted" ? "Review & resume →" : "View run →")}
					</div>
				</div><code class="meta">${esc(r.id)}</code>
			</section>`;
		}).join("")}`;
}

function runResult(r, action) {
	const {id, state, judgement:j} = r;
	const running = !r.archived && (state === "accepted" || state === "running");
	const rescore = r.kind === "rescore";
	const verdict = v => v ? "Matched" : "Missed";
	const pending = r.scheduled - r.completed;
	const control = (label, actionName, style) => action(label, {action:actionName, arc:"workbench", id}, style);
	return `<h1>${rescore ? "Saved answer check" : "Local scripted run"} · ${esc(state)}</h1>
		<p class="intro" role="status">${esc(r.completed)} of ${esc(r.scheduled)} ${rescore ? "check" : "attempts"} finished ·
			${esc(r.calls ?? "Unknown")} ${rescore ? "provider" : "local script"} ${r.calls === 1 ? "call" : "calls"} · $${esc(r.plan?.maxSpend)} maximum spend</p>
		${running ? '<p id="poll">Checking progress automatically. You can leave and return from Run history.</p>' : ""}
		${r.error || r.errors ? `<p role="alert">${esc(r.error || r.errors + " execution errors")}</p>` : ""}
		${["failed","stopped"].includes(state) && pending ? `<p>${pending} unfinished. Start a separate run to try again.</p>` : ""}
		${state === "cancelled" ? `<p>Cancelled with ${pending} unfinished. Saved results are preserved.</p>` : ""}
		${r.archived ? "<p>Archived run · read only</p>" : ""}
		${!r.archived && state === "interrupted" ? `<p>Resume the ${pending} remaining attempts with the local script. Finished attempts stay intact.</p>
			${control("Resume run","resume")}` : ""}
		${!r.archived && (running || state === "interrupted") ? (r.cancelRequested ? "Cancellation requested." :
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

function scheduledRuns(d) {
	const saved = new Map(d.runs.map(r => [r.id,r]));
	const names = {maxSessions:"Session limit", maxCostUsd:"USD limit", maxInputTokens:"Input token limit"};
	return `<details class="task-list" data-key="${esc("runs:" + d.arc)}"><summary>${icon("down")} Runs <small>${saved.size}</small></summary><div>
		${d.schedule.map(slot => {
			const r = saved.get(slot.id);
			const label = esc([slot.question,slot.condition,"repeat " + slot.repeat].join(" · "));
			if (!r) return `<button data-evaluation="${esc(d.arc)}" data-slot="${esc(slot.id)}">Run offline · ${label}</button>`;
			const caps = Object.entries(r.caps ?? {}).map(([key,value]) => names[key]+" "+value).join(", ") || "No caps";
			return `<p>${label} · <b>${esc(r.state)}</b> · ${esc(caps)} · ${esc(r.inputTokens ?? "—")} input tokens · $${esc(r.estimatedUsd ?? "—")} ${esc(r.error || r.overrun || "")}</p>`;
		}).join("")}
	</div></details>`;
}
