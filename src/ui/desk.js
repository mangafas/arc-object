// A view on the two read-only representations. Keep arguments out of shared URLs.
async function showDesk(parent, state, prior = {}) {
	const root = document.createElement("div");
	parent.replaceChildren(root);
	root.innerHTML = `
		<nav>
			<svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="3.5">
				<path d="M3 23V17A14 14 0 0 1 17 3H23M10 23V17A7 7 0 0 1 17 10H23M17 23V17H23"/>
			</svg>
			<b>Eval Desk</b>
			<a href="#/">Arc browser ↗</a>
		</nav>
		<main><p role="status">Reading experiment…</p></main>`;
	const page = $("main", root);
	const save = () => history.replaceState({desk: state}, "");
	const visit = (next, cache) => {
		history.pushState({desk: next}, "", "#/desk");
		showDesk(parent, next, cache);
	};
	const read = async request => {
		try {
			return {request, ...await postAsk(request)};
		} catch (error) {
			return {request, error: String(error)};
		}
	};
	const count = overviewData.keys.find(k => k.key === "experiment")?.listedBy;
	const discovery = count > 20 ? {key: "experiment", limit: count} : {key: "experiment"};
	const found = prior.found ?? await read(homeFind(discovery));
	if (!root.isConnected) return;
	const ids = found.value ?? [];
	const arc = state.arc ?? ids[0];
	const args = state.args ?? {};
	const subject = prior.subject ?? (ids.includes(arc) ? await api("/api/arc/" + encodeURIComponent(arc)) : null);
	if (!root.isConnected) return;
	const canRead = (key, type = "code") => subject?.keys?.some(k => k.key === key && k.type === type);
	if (!canRead("experiment")) {
		page.innerHTML = `<h1>Experiment unavailable</h1>${failure(found)}${binding(found)}`;
		return;
	}
	state.arc = arc;
	save();
	const study = prior.study ?? await read({arc, key: "experiment", args});
	if (!root.isConnected) return;
	const data = study.value;
	const menu = ids.length === 1 ? `<code>${esc(arc)}</code>` :
		`<select aria-label="Experiment" id="subject">${options(ids, arc)}</select>`;
	const context = `<div class="context">${menu}${arcLink(arc, "All keys ↗")}</div>`;
	const goBack = '<button id="back" class="ghost">← Back to comparison</button>';
	const views = [study, found];
	let content;
	if (data?.status !== "ok" || !Array.isArray(data.rows)) {
		content = `<h1>Experiment unavailable</h1>${failure(study)}`;
	} else if (state.id) {
		page.innerHTML = goBack + '<p role="status">Reading evidence…</p>';
		$("#back", page).onclick = () => history.back();
		const attempt = canRead("observation") && await read({arc, key: "observation", args: {id: state.id}});
		if (!root.isConnected) return;
		if (attempt) views.unshift(attempt);
		const row = data.rows.find(r => [r.left, r.right].some(s => s.attempts.some(a => a?.id === state.id)));
		content = goBack + (attempt?.value?.status === "ok" && attempt.value.item
			? observation(attempt.value, row)
			: `<h1>Observation unavailable</h1>${attempt ? failure(attempt) : "No observation code key."}`);
	} else {
		content = comparison(data, args, canRead("spikeGuide", "markdown"));
	}

	page.innerHTML = `${context}${content}
		<footer><h3>Inspection receipts</h3>${views.map(binding).join("")}</footer>`;
	if ($("#back", page)) $("#back", page).onclick = () => history.back();
	const guide = $("#guide", page);
	if (guide) guide.addEventListener("toggle", async () => {
		if (!guide.open || guide.querySelector("div")) return;
		const target = document.createElement("div");
		guide.append(target);
		target.textContent = "Reading guide…";
		const answer = await read({arc, key: "spikeGuide", args: {}});
		target.innerHTML = `<p>${esc(answer.value || answer.receipt?.error || answer.error || "Guide unavailable")}</p>${binding(answer)}`;
	});
	if ($("#subject", page)) $("#subject", page).onchange = e => visit({arc: e.target.value}, {found});
	const pair = {left: data?.left, right: data?.right, scope: data?.scope, query: args.query};
	function compare(change, focus) {
		visit({arc, args: {...pair, ...change}, focus}, {found, subject});
	}
	for (const select of page.querySelectorAll("[data-side]")) {
		select.onchange = () => compare({[select.dataset.side]: select.value}, select.id);
	}
	for (const b of page.querySelectorAll("[data-scope]")) b.onclick = () => compare({scope: b.dataset.scope}, b.id);
	const form = $("#filter", page);
	if (form) form.onsubmit = e => {
		e.preventDefault();
		compare({query: $("#query", page).value.trim()}, "query");
	};
	if ($("#reset", page)) $("#reset", page).onclick = () => compare({query: "", scope: "all"}, "query");
	for (const b of page.querySelectorAll("[data-attempt]")) {
		b.onclick = () => {
			state.focus = b.id;
			save();
			const next = {arc, args, id: b.dataset.attempt};
			if (!state.id) visit(next, {found, study, subject});
			else {
				// Switching repeats keeps Back one step from the matrix.
				history.replaceState({desk: next}, "");
				showDesk(parent, next, {found, study, subject});
			}
		};
	}
	const sections = [...page.querySelectorAll("details")];
	// The native toggle event can arrive after a reload. Observe the attribute itself.
	const track = new MutationObserver(() => {
		if (!root.isConnected) return;
		state.expanded = sections.flatMap((s, n) => s.open ? [n] : []);
		save();
	});
	sections.forEach((d, i) => {
		if (state.expanded?.includes(i)) d.open = true;
		track.observe(d, {attributeFilter: ["open"]});
	});
	const heading = $("h1", page);
	heading.tabIndex = -1;
	window.scrollTo(0, 0);
	(document.getElementById(state.focus) ?? heading).focus();
}

function failure({error, receipt, value}) {
	return `<p role="alert">${esc(error ?? receipt?.error ?? value?.status ?? receipt?.status ?? "No data")}</p>
		${list(value?.issues)}<p><a href="/">Return to experiments</a></p>`;
}

function binding({request, receipt}) {
	const key = request.key;
	return `<div class="binding">
		<b>${esc(key)}</b>
		${receipt ? arcLink(receipt.id) : "No receipt"}
		${key === "find" ? "" : arcLink(key, "Source & meaning")}
		${requestCopy(request)}
	</div>`;
}

function options(names, selected, other) {
	return names.map(n => `<option ${n === selected ? "selected" : ""} ${n === other ? "disabled" : ""}>${esc(n)}</option>`).join("");
}

function list(values = []) {
	return values.length ? `<ul>${values.map(v => `<li>${esc(v)}</li>`).join("")}</ul>` : "";
}

function timestamp(at) {
	const date = new Date(at);
	return at && Number.isFinite(+date) ? date.toLocaleString("en-GB", {dateStyle: "medium", timeStyle: "short", timeZone: "UTC"}) + " UTC" : "Time unknown";
}

function comparison(data, args, hasGuide) {
	const {title, models, at, totals, left, right, rows, scope, conditions} = data;
	const names = conditions.map(c => c.name);
	const metric = (value, label) => `<div><b>${esc(value)}</b> ${label}</div>`;
	const condition = (c, side) => {
		const label = side === "left" ? "Left condition" : "Right condition";
		const number = n => n == null ? "—" : esc(n.toLocaleString("en-US"));
		return `<tr>
			<th scope="row"><select aria-label="${label}" id="${side}" data-side="${side}">${options(names, c.name, side === "left" ? right : left)}</select></th>
			<td>${number(c.correct)} / ${number(c.attempted)}<meter min="0" max="${esc(c.scheduled)}" value="${esc(c.correct)}"></meter></td>
			<td>${number(c.scheduled)}</td><td class="${c.failed ? "bad" : ""}">${number(c.failed)}</td>
			<td>${number(c.ask_errors)}</td><td>${number(c.input)}</td><td>${number(c.output)}</td>
			<td>${c.wall_ms == null ? "—" : number(c.wall_ms / 1000) + " s"}</td>
			<td>${c.estimated_usd == null ? "—" : "$" + esc(c.estimated_usd.toFixed(4))}</td>
		</tr>`;
	};
	const filters = [["failed", "Failed"], ["recurring", "Recurring"], ["all", "All tasks"]];
	return `
		<h1>${esc(title)}</h1>
		<div class="summary">
			<div>${esc(models.join(", "))} · Last attempt ${timestamp(at)}</div>
			<div class="metrics">
				${metric(totals.correct + " / " + totals.attempted, "correct")}
				${metric(totals.failed, "failed")}
				${metric(totals.scheduled, "scheduled")}
				${totals.ask_errors != null ? metric(totals.ask_errors, "ask errors") : ""}
				${totals.attempted < totals.scheduled ? '<strong class="bad">Incomplete</strong>' : ""}
				${totals.errors ? metric(totals.errors, "errors") : ""}
			</div>
		</div>
		<div class="scroll panel" tabindex="0" role="region" aria-label="Condition totals">
			<table role="table" aria-label="Condition totals">
				<thead><tr><th>Compare</th><th>Correct / tried</th><th>Scheduled</th><th>Failed</th>
					<th>Ask errors</th><th>Input tokens</th><th>Output</th><th>Elapsed</th><th>Est. USD</th></tr></thead>
				<tbody>${condition(conditions.find(c => c.name === left), "left")}
					${condition(conditions.find(c => c.name === right), "right")}</tbody>
			</table>
		</div>
		${hasGuide ? '<details id="guide"><summary>Condition guide</summary></details>' : ""}
		<div class="note">Totals cover all tasks. Input includes cache reads and writes. Elapsed time sums recorded runs. API estimates exclude unknown retries.</div>
		<div class="tools">
			<h2>Tasks <small>${rows.length}</small></h2>
			<div class="filters">${filters.map(([id, label]) => `<button id="scope-${id}" data-scope="${id}" aria-pressed="${scope === id}">${label}</button>`).join("")}</div>
			<form id="filter" role="search">
				<input type="search" id="query" aria-label="Search by question, project, model or ID" placeholder="Question, project, model or ID" value="${esc(args.query)}">
				<button aria-label="Search"><svg width="17" height="17" viewBox="0 0 20 20" stroke="currentColor" stroke-width="2" fill="none"><circle cx="8" cy="8" r="6"/><path d="m13 13 5 5"/></svg></button>
			</form>
		</div>
		<div class="panel matrix">
			<div class="row labels"><span>Task / question</span><span>${esc(left)}</span><span>${esc(right)}</span></div>
			${rows.map((r, i) => `<div class="row">
				<div><b>${esc(r.task)}</b> ${r.left.recurring || r.right.recurring ? '<span class="badge bad">Recurring</span>' : ""}
					<div class="question">${esc(r.question)}</div></div>
				${repeats(r, i)}
			</div>`).join("") || '<p class="zero">No matching tasks for this pair. <button id="reset">Show all tasks</button></p>'}
		</div>
		<div class="note">Select a repeat to inspect its evidence. Recurring means one condition failed every scheduled repeat.</div>`;
}

function repeats(row, index, selected) {
	return [row.left, row.right].map((side, i) => `<div class="runs">
		<span>${esc(side.name)}</span>
		${side.attempts.map((a, n) => {
			const outcome = !a ? "missing" : a.error ? "error" : a.correct ? "correct" : "failed";
			const label = esc(`${row.task} ${side.name} repeat ${n + 1} ${outcome}`);
			if (!a) return `<span class="missing" aria-label="${label}" title="${label}">– ${n + 1}</span>`;
			const mark = a.correct ? "M2 7l4 4 7-8" : "M3 3l8 8M11 3l-8 8";
			return `<button aria-label="${label}" title="${label} · ${esc(a.id)}" class="${a.correct ? "good" : "bad"}"
				data-attempt="${esc(a.id)}" id="repeat-${index}-${i}-${n}" ${a.id === selected ? 'aria-current="true"' : ""}>
				${a.error ? "!" : `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="${mark}"/></svg>`} ${n + 1}</button>`;
		}).join("")}
	</div>`).join("");
}

function observation(data, row) {
	const {item, trace, replay} = data;
	const r = item.record;
	const {scorer} = trace;
	const text = value => `<pre>${esc(typeof value === "string" ? value : JSON.stringify(value, null, 2))}</pre>`;
	const block = (title, html) => `<details><summary>${esc(title)}</summary>${html}</details>`;
	const long = value => String(value).length > 600 ? block("Show full text", text(value)) : text(value);
	const values = items => items?.join(", ") || (items ? "None" : "Unknown");
	const meta = pairs => `<dl>${Object.entries(pairs).map(([k,v]) => `<dt>${esc(k)}</dt><dd>${esc(v ?? "Unknown")}</dd>`).join("")}</dl>`;
	const history = trace.status !== "ok" ? "" : `
		${trace.delivered != null ? `
			<h3>Delivered context · Pi entry ${esc(trace.systemEntry)}</h3>
			<p>${esc(trace.instruction)}</p>${long(trace.delivered)}
			<h3>Final text · Pi entry ${esc(trace.answerEntry)}</h3>${long(trace.final)}` :
			`<p>Answer entry ${esc(trace.answerEntry)} · Tool entries ${esc(values(trace.toolEntries))}</p>`}
		${meta({"Keys shown": values(trace.shownKeys), "Tools": values(trace.tools), "Prompt SHA-256": trace.promptSha256})}
		${block(`Historical asks · ${trace.asks.length} of ${trace.askCount}`,
			trace.asks.map(a => `<p>#${esc(a.seq)} · <b>${esc(a.key)}</b> · ${a.delivery ? "delivery" : "ask"} ${a.variant ? "· variant" : ""} · ${esc(a.status)}<br><code>${esc(a.source)}</code></p>`).join(""))}`;
	return `
		<div class="title">
			<h1>${esc(r.task)} · ${esc(r.arm)}/${esc(r.handle_form)} · Repeat ${esc(r.run)}</h1>
			<span class="badge ${r.correct ? "good" : "bad"}">${r.correct ? "Correct" : "Failed"}</span>
			${row ? repeats(row, "detail", item.id) : ""}
		</div>
		<div class="summary"><code>${esc(item.id)}</code> ${timestamp(r.at)}</div>
		<p class="prompt">${esc(data.question)}</p>
		<div class="answers">
			<div class="panel"><b>Expected</b>${long(r.expected)}</div>
			<div class="panel"><b>Observed</b>${long(r.answer ?? "No answer")}</div>
		</div>
		${r.error ? `<p role="alert">${esc(r.error)}</p>` : ""}
		<div class="columns">
			<section class="panel">
				<h2>Pi evidence</h2>
				<div class="gap">${trace.status === "ok" ? "" : "Trace unavailable · "}${esc(trace.gap)}</div>
				${history}
			</section>
			<div>
				<section class="panel">
					<h2>Original score</h2>
					${meta({"Model": r.model, "Held arcs": data.held, "Asks": r.asks, "Ask errors": r.ask_errors, "Deliveries": r.asks_delivered, "Scorer": scorer.method})}
					${block("Provenance & run log", meta({
						"Importer": data.importer, "Log": data.source + " · line " + item.line,
						"Log SHA-256": data.digest, "Line SHA-256": item.sha256, "Tasks": data.task_source,
						"Tasks SHA-256": data.task_digest, "Scorer": scorer.path + (scorer.available ? "" : " (unavailable)"),
						"Scorer SHA-256": scorer.sha256, "Pi archive": trace.log?.path, "Pi SHA-256": trace.log?.sha256,
						"Receipts": trace.receipts?.path, "Receipt SHA-256": trace.receipts?.sha256,
					}) + text(r))}
				</section>
				<section class="panel">
					<h2>Replay preview</h2>
					<code>${esc(replay.case)}</code>
					<h3>Local rescore</h3>${esc(replay.rescore)}
					<h3>Fresh model call</h3>${esc(replay.rerun)}
					${block("Inputs & requirements", "<p>No input changes proposed.</p>" + text(replay.inputs) +
						list(replay.requires) + "<h3>Unknowns</h3>" + list(replay.unknown))}
				</section>
			</div>
		</div>`;
}

