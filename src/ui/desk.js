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
	const {view = "desk"} = state;
	root.innerHTML = `
		<nav aria-label="Eval Desk">
			<button class="brand" data-go="home">
				<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
					<path d="M2 20V9h5v11zm7 0V3h5v17zm7 0V6h5v14z"/>
				</svg>Eval Desk
			</button>
			<button class="picker" data-go="catalog" aria-label="Experiments"><span>Experiments</span> ${icon("down")}</button>
			<span class="spacer"></span>
			${work ? `<button data-go="history" aria-label="Run history">${icon("history")}<span>Run history</span></button>
				<button class="primary" data-go="new" aria-label="+ New local run">${icon("plus")} New local run</button>` : ""}
		</nav>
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
	let subject, currentRun, workspace;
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
		const b = e.target.closest("button");
		if (!b) return;
		const {go, run, open} = b.dataset;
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
		} else if (run) visit({view:"run", operation:run, pins:state.pins});
		else if (open) visit({arc:open, pins:state.pins});
		else if (go === "back") history.back();
		else if (go === "home") visit({});
		else if (go === "new") visit({view:"new", operation:crypto.randomUUID()});
		else if (go === "history" || go === "catalog") visit({view:go, pins:state.pins});
		else if (go === "refresh") visit({...state, focus:b.id}, {}, true);
		else if (go === "rescore") visit({view:go, arc:state.arc, id:b.dataset.id, operation:crypto.randomUUID()});
	});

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
		const [found, historyResult] = await Promise.all([read(discover), work ? local({}) : null]);
		if (!root.isConnected) return;
		const ids = found.value;
		if (!Array.isArray(ids) || !ids.length) return failure(found);
		const runs = historyResult?.value?.runs ?? [];
		const active = runs.filter(r => ["running","accepted","interrupted","unknown","failed"].includes(r.state));
		const available = ids.filter(id => !runs.some(r => "trial." + r.id === id));
		const issues = historyResult && !historyResult.value?.runs ? '<p role="alert">Run history unavailable</p>' : "";
		if (view === "catalog") {
			const studies = await Promise.all(available.map(arc => experiment(arc)));
			return `<h1>Experiments</h1>${studies.map(study => {
				const d = study.value;
				return `<section class="entry"><button data-open="${esc(study.request.arc)}"><strong>${esc(d?.title || study.request.arc)}</strong> · ${esc(d?.question)} →</button>
					${d?.totals ? meta(d) + deskViews.outcome(d) : failure(study)}</section>`;
			}).join("")}${issues}${runs.length ? `<h2>Local work</h2>${historyRows(runs)}` : ""}`;
		}
		const arc = state.arc ?? available[0] ?? ids[0];
		subject = state.arc = arc;
		const [study, info] = await Promise.all([experiment(arc), arcView(arc)]);
		if (!root.isConnected) return;
		const data = study.value;
		if (data?.status !== "ok" || !data.totals) return failure(study);
		$(".picker span", root).textContent = data.title || arc;
		if (view === "rescore") {
			const item = await read({arc, key:"observation", args:{id:state.id}});
			const o = item.value;
			if (!o?.item || o.snapshot !== data.snapshot) return back + failure(item, "Answer unavailable");
			return back + rescore(o) + action("Save new judgement",
				{action:"rescore", id:state.operation, attempt:state.id}, "primary", !o.trace?.scorer?.available);
		}
		const guide = info?.keys?.some(k => k.key === "spikeGuide" && k.type === "markdown");
		const history = $('[data-go="history"]', root);
		if (history && active.length) history.append(" (" + active.length + ")");
		workspace = {data, state, save, work, guide, read, issues};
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
	page.innerHTML = `<div class="sheet">${html}</div>${footer}`;
	const pause = $("#pause", page);
	if (pause) pause.onchange = () => {
		const command = commands.get("start");
		command.pauseAfterOne = pause.checked;
		$("#commands-start", page).innerHTML = runCopy(command);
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
