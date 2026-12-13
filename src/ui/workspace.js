// A schedule is read once. Each inspector owns its observation, evidence and receipt.
function icon(name) {
	const paths = {
		down:"M5 8l7 7 7-7", close:"M6 6l12 12M18 6L6 18", plus:"M5 12h14M12 5v14",
		history:"M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v6l4 2",
		search:"M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M16 15l5 6",
		pin:"M15 3l6 6M16 4l-7 5-4 1 9 9 1-4 5-7M9 15l-6 6",
		columns:"M3 4h18v16H3zM9 4v16m6-16v16",
		panel:"M3 4h18v16H3zM14 4v16", expand:"M4 10V4h6m4 16h6v-6M4 4l6 6m10 10-6-6",
		compare:"M4 7h16l-4-4M20 17H4l4 4", grid:"M3 4h18v16H3zM3 9h18M9 9v11m6-11v11M3 15h18",
		usage:"M4 4v16h17M9 15V9m5 6V4m5 11v-4", info:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5m0-9v.5",
	};
	return `<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}

// Adapted from trading-desk/frontend/record-workspace.js. Keep a proportion across resizes.
function wireDivider(shell, state, save) {
	const divider = $(".divider", shell);
	const resize = ratio => {
		state.split = Math.max(25, Math.min(ratio, 75));
		shell.style.setProperty("--split", state.split + "%");
		divider.setAttribute("aria-valuenow", Math.round(state.split));
	};
	if (state.split) resize(state.split);
	divider.onpointerdown = e => {
		if (e.button !== 0) return;
		divider.setPointerCapture(e.pointerId);
		shell.classList.add("resizing");
	};
	divider.onpointermove = e => {
		if (!divider.hasPointerCapture(e.pointerId)) return;
		const box = shell.getBoundingClientRect();
		resize(100 * (e.clientX - box.left) / box.width);
	};
	divider.onlostpointercapture = () => {
		shell.classList.remove("resizing");
		save();
	};
	divider.ondblclick = () => {
		delete state.split;
		shell.style.removeProperty("--split");
		divider.setAttribute("aria-valuenow", shell.classList.contains("paired") ? 45 : 62);
		save();
	};
	divider.onkeydown = e => {
		if (e.key === "Enter") return divider.ondblclick();
		if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
		e.preventDefault();
		resize(100 * $(".schedule",shell).offsetWidth / shell.clientWidth + (e.key === "ArrowLeft" ? -3 : 3));
		save();
	};
}

async function mountWorkspace(page, {data:d, state, save, refresh, judging, guide, read, issues}) {
	const shell = $(".shell", page);
	const study = d.kind === "study";
	const phone = matchMedia("(max-width: 760px)");
	const names = d.conditions.map(c => c.name);
	const t = d.totals;
	state.narrowing ??= {tasks:state.selection?.tasks,where:state.selection?.where,count:state.selection?.count};
	state.columns ??= names;
	if (!Array.isArray(state.columns) || !state.columns.length || state.columns.some(c => !names.includes(c))) {
		shell.innerHTML = '<p role="alert">Selection unavailable. Check the condition names.</p>';
		return;
	}
	state.scope ??= "all";
	state.pins ??= [];
	state.query ??= "";
	state.tab ??= "results";
	const metrics = {disagreement:"Disagreements", points:"Points", opening_input:"Opening input", requests:"Model requests", asks:"Asks", wall_ms:"Time", estimated_usd:"Est. cost", input:"Input tokens", output:"Output tokens", ask_errors:"Ask errors"};
	const available = Object.keys(metrics).filter(k => d.conditions.some(c => c[k] != null));
	if (!available.includes(state.metric)) state.metric = "";
	const format = v => {
		if (v == null) return "—";
		if (state.metric === "wall_ms") return (v / 1000).toFixed(1) + "s";
		if (state.metric === "estimated_usd") return "$" + v.toFixed(4);
		return v.toLocaleString("en-US");
	};
	const records = new Map();
	for (const q of d.questions) for (const g of q.groups) for (const a of g.attempts) {
		if (a) records.set(a.id, q.task);
	}
	const ref = id => ({arc:d.arc, id, snapshot:d.snapshot, title:d.title});
	const pinned = id => state.pins.some(p => p.arc === d.arc && p.id === id);
	const filters = study ? [["all","All"],["review","Non-pass"]] :
		[["all","All"],["failed","Misses"],["recurring","Recurring"]];
	const tab = (key, title, image) => `<button data-tab="${key}">${icon(image)}${title}</button>`;
	shell.innerHTML = `
		<div class="schedule">
			<div class="tabs">
				${tab("results", study ? "Findings" : "Results","grid")}
				${study ? "" : tab("usage","Usage","usage")}
				${tab("info","Details","info")}
				<span class="spacer"></span>
				<button id="inspect" title="Show inspector">${icon("panel")} Inspector</button>
			</div>
			${issues}
			<div class="headline">
			${study ? `<h1>${esc(d.question)}</h1>${deskViews.outcome(d)}` :
				`<h1><strong>${t.attempted ? (t.percent).toFixed(1) + "%" : "—"}</strong> matched</h1>
				<button data-overall="attempted" style="font:inherit;color:inherit;padding:0;height:auto">${esc(t.correct)} / ${esc(t.attempted)} ${t.errors ? "attempts" : "answers"}</button>
				<button data-overall="failed" class="miss" style="font:inherit;padding:0;height:auto">${esc(t.failed)} misses · ${esc(t.missedQuestions)} questions</button>
				${t.scheduled !== t.attempted ? `<button data-overall="scheduled" style="font:inherit;color:inherit;padding:0;height:auto">${t.attempted} of ${t.scheduled} scheduled attempts recorded</button>` : ""}
				<span class="spacer"></span><code>${esc(d.models.join(", ") || (d.kind === "local" ? "Local script" : "No recorded model"))}</code>`}
			${judging ? `<label>Judge <select data-judge aria-label="Judge">${d.judges.map(j =>
				`<option value="${esc(j)}" ${j===d.judge?"selected":""}>${esc(j === "default" ? "Default" : j)}</option>`).join("")}</select></label>
				${d.judge !== "default" ? "<span>Default where unreviewed</span>" : ""}
				${t.disagreement ? `<button data-overall="disagreement">${t.disagreement} disagreement${t.disagreement===1?"":"s"}</button>` : ""}` : ""}
			${d.kind === "local" ? runLink(d.arc.slice(6), d.state + " ↗") : ""}
			</div>
			<div class="matrix">
				<div class="tools">
					<div class="filters">${filters.map(([key,label]) => `<button data-scope="${key}" aria-label="${label}" ${key === "recurring" ? 'title="All repeats missed in at least one visible condition"' : ""}>${label} <span></span></button>`).join("")}</div>
					<span class="spacer"></span>
					${available.length ? `<select id="measure" aria-label="Cell metric">
						<option value="">Outcomes</option>
						${available.map(k => `<option value="${k}" ${state.metric === k ? "selected" : ""}>${metrics[k]}</option>`).join("")}
					</select>` : ""}
					<label class="search">${icon("search")}<input type="search" id="query" aria-label="Question, model or ID" placeholder="Search" value="${esc(state.query)}"><kbd>/</kbd></label>
					<details class="column-menu">
						<summary>${icon("columns")} Columns</summary>
						<div>${d.conditions.map(c => `<label><input type="checkbox" value="${esc(c.name)}"><b>${esc(c.name)}</b> ${esc(c.label === c.name ? "" : c.label)}</label>`).join("")}
						<button data-reset-columns>Show all</button></div>
					</details>
				</div>
				<div class="analysis" style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:0 18px 5px;font-size:12px">
					<strong data-description></strong>
					${study ? "" : `<select aria-label="Select misses by" data-unit hidden><option value="task">Whole tasks</option><option value="attempt">Failed attempts</option></select>
					<select aria-label="Evaluate scope against" data-basis></select>
					<select aria-label="Baseline" data-baseline></select>
					<select aria-label="Challenger" data-challenger></select>
					<span data-difference></span>`}
				</div>
				<div class="table-scroll"></div>
				<div class="legend"></div>
			</div>
			<dialog data-members style="max-height:65vh;color:inherit;border:1px solid var(--line);border-radius:8px"></dialog>
			<div class="usage"></div>
			<div class="info">
				<h2>${esc(d.question)}</h2>${meta(d)}<p>${esc(d.explanation)}</p>
				${deskViews.outcome(d)}
				${d.conditions.map(c => `<p><b>${esc(c.name)}</b> ${c.label !== c.name ? esc(c.label) : ""}<br>${esc(c.description)}</p>`).join("")}
				${guide ? '<details id="guide"><summary>Condition guide</summary></details>' : ""}
				${block("Snapshot", `<code>${esc(d.snapshot)}</code>`)}
			</div>
		</div>
		<div class="divider" role="separator" tabindex="0" aria-label="Resize inspector" aria-orientation="vertical" aria-valuenow="62" aria-valuemin="25" aria-valuemax="75"></div>
		<div class="inspector">
			<div class="panel-bar">
				<button data-hide aria-label="Hide inspector" title="Hide inspector (Esc)">${icon("panel")}</button>
				<b>Inspector</b><span class="spacer"></span>
				<button data-clear>Clear pins</button>
				<button data-expand aria-label="Expand inspector" title="Expand inspector">${icon("expand")}</button>
			</div>
			<div class="panes"></div>
		</div>`;
	const taskPicker = $(".task-picker",page.parentElement);
	const grid = $(".table-scroll",page);
	grid.style.setProperty("--rows", Math.max(1,t.questions + 2));
	const panes = $(".panes",page);
	const menu = $(".column-menu",page);
	const query = $("#query",page);
	grid.onscroll = () => { state.scroll = [grid.scrollLeft,grid.scrollTop]; };
	const judge = $("[data-judge]",page);
	if (judge) judge.onchange = () => refresh({judge:judge.value});
	const measure = $("#measure",page);
	if (measure) measure.onchange = () => {
		state.metric = measure.value;
		state.sort = null;
		filter();
	};
	const guideSection = $("#guide",page);
	if (guideSection) guideSection.ontoggle = async () => {
		if (!guideSection.open || guideSection.querySelector("div")) return;
		const target = document.createElement("div");
		guideSection.append(target);
		const r = await read({arc:d.arc, key:"spikeGuide", args:{}});
		target.innerHTML = `<p>${esc(r.value || r.receipt?.error || r.error || "Guide unavailable")}</p>${binding(r)}`;
	};
	wireDivider(shell, state, save);

	function mark(a, g, task, index) {
		if (!a) return `<span class="mark" data-status="missing" title="Missing record" aria-label="Missing record">·</span>`;
		const condition = d.conditions.find(c => c.name === g.name);
		const status = deskViews.status(a.status, d.kind);
		const evidence = deskViews.integrity(a);
		const label = [task,condition.label,"repeat " + a.run,status,evidence].filter(Boolean).join(" · ");
		const glyph = {correct:"✓", incorrect:"×", abstained:"−", error:"!", pending:"·", partial:"◐", invalid:"×", unknown:"?"}[a.status] ?? "?";
		const flag = a.integrity && a.integrity.state !== "ok" ? ` data-integrity="${esc(a.excluded ? "contaminated" : a.integrity.state)}"` : "";
		return `<button class="mark" data-status="${esc(a.status)}"${flag} data-attempt="${esc(a.id)}" data-index="${index}" aria-label="${esc(label)}" title="${esc(label)}">${glyph}</button>`;
	}
	let current, revision = 0;
	function args() {
		const {tasks,where,count} = state.narrowing ?? {};
		return {view:"selection", judge:d.judge, snapshot:d.snapshot, columns:state.columns, scope:state.scope, query:state.query,
			unit:study ? "judgement" : state.unit ?? state.selection?.unit ?? "task",
			basis:state.basis || undefined, baseline:state.baseline, challenger:state.challenger,
			tasks, where, count, measures:[state.metric || "correct","scheduled"], by:[]};
	}
	async function renderGrid() {
		const request = ++revision;
		const response = await read({arc:d.arc,key:"experiment",args:{...args(),grid:true}});
		if (request !== revision || !page.isConnected) return;
		const v = response.value;
		if (v?.status !== "ok") {
			shell.innerHTML = v?.status === "stale"
				? `<div role="alert">Stale snapshot. <button data-go="refresh-selection" data-snapshot="${esc(v.snapshot)}">Refresh selection</button></div>`
				: failure(response,"Selection unavailable.");
			return;
		}
		current = v;
		state.selection = args();
		// An unsuccessful search has no members. Keep the typed text in history only.
		if (!v.tasks && state.query) state.selection = {...state.selection,query:"",tasks:[]};
		save();
		const conditions = v.headings;
		const predicate = v.predicate;
		const subject = predicate.conditions.length === 1 ? predicate.conditions[0] : "a visible condition";
		const description = {all:"", recurring:` where ${subject} missed every repeat`,
			failed:v.unit === "attempt" ? " that failed in " + subject : ` with misses in ${subject}`,
			mixed:` with matches and misses in ${subject}`, review:" without a pass"};
		const size = v.unit === "task" ? v.tasks : v.totals.scheduled;
		$("[data-description]",page).textContent = size + " " + v.unit + (size === 1 ? "" : "s") + description[predicate.scope];
		if (!study) {
			const unit = $("[data-unit]",page);
			unit.hidden = state.scope !== "failed" && v.unit !== "attempt";
			unit.options[1].textContent = state.scope === "failed" ? "Failed attempts" : "Recorded attempts";
			unit.value = v.unit;
			unit.onchange = () => { state.unit = unit.value; filter(); };
			for (const key of ["basis","baseline","challenger"]) {
				const el = $("[data-"+key+"]",page);
				el.style.cssText = "font:inherit;color:inherit;background:white;border:1px solid var(--line);border-radius:5px;padding:2px 4px;max-width:100%";
				el.hidden = key === "basis" ? !["failed","recurring","mixed"].includes(state.scope) : conditions.length < 2;
				el.innerHTML = (key === "basis" ? '<option value="">Any condition</option>' : "") + conditions.map(c =>
					`<option value="${esc(c.name)}" ${state[key] === c.name ? "selected" : ""}
					${key === "challenger" && state.baseline === c.name ? "disabled" : ""}>${key === "basis" ? "" : key === "baseline" ? "From " : "To "}${esc(c.name)}</option>`).join("");
				el.onchange = () => { state[key] = el.value; filter(); };
			}
			const diff = v.totals.comparison?.[state.metric || "correct"];
			$("[data-difference]",page).textContent = !diff ? "" : diff.reason ??
				`${diff.difference > 0 ? "+" : ""}${diff.difference.toLocaleString("en-US",{maximumFractionDigits:6})} ${diff.unit}`;
		}
		for (const b of page.querySelectorAll("[data-scope]")) {
			const scope = b.dataset.scope;
			b.setAttribute("aria-pressed", scope === state.scope);
			$("span", b).textContent = v.scopeCounts[scope] ?? "";
		}
		for (const box of menu.querySelectorAll("input")) {
			box.checked = state.columns.includes(box.value);
			box.disabled = box.checked && state.columns.length === 1;
		}
		$("summary",menu).classList.toggle("active",state.columns.length !== names.length);
		const visible = study ? v.findings : v.questions;
		const metric = state.metric;
		const sort = conditions.findIndex(c => c.name === state.sort);
		const value = g => g[metric || "failed"];
		if (sort >= 0 && !study) visible.sort((a,b) => {
			const x = value(a.groups[sort]), y = value(b.groups[sort]);
			return x == null || y == null ? Number(x == null) - Number(y == null) : (state.ascending ? x-y : y-x);
		});
		const max = v.maxima[metric];
		const heading = study ? [] : conditions.map((c,i) => {
			const active = sort === i;
			const total = metric ? format(value(c)) : c.correct + "/" + c.attempted;
			return `<th scope="col" aria-sort="${active ? (state.ascending ? "ascending" : "descending") : "none"}">
				<button data-sort="${esc(c.name)}" title="${esc(c.label)} · Sort by ${metrics[metric] || "misses"}">${esc(c.name)}${active ? state.ascending ? " ↑" : " ↓" : ""}</button><small><button data-open-count="${esc(c.name)}" data-count="${metric==="disagreement"?"disagreement":""}" title="Open contributing attempts">${total}</button></small></th>`;
		});
		const choices = v.questions;
		taskPicker.innerHTML = '<option disabled value="">Tasks (' + v.tasks + ')</option>' + choices.map(q =>
			`<option value="${esc(q.task)}" title="${esc(q.question)}">${esc(q.task)}</option>`).join("");
		taskPicker.disabled = !choices.length;
		const cell = (g,task) => {
			const marks = g.attempts.map((a,i) => mark(a,g,task,i)).join("");
			const width = max ? 100 * (value(g) ?? 0) / max : 0;
			const amount = metric ? `<div class="amount" style="--bar:${width}%">${format(value(g))}</div>` : "";
			return `<td>${amount}<div class="marks">${marks || "—"}</div></td>`;
		};
		grid.classList.toggle("measured", !!metric);
		if (!visible.length) grid.innerHTML = '<p class="no-results">No matching questions. <button data-reset>Show all questions</button></p>';
		else if (study) grid.innerHTML = visible.map(({a,task,question,name}) =>
			`<button class="finding" data-row-task="${esc(task)}" data-attempt="${esc(a.id)}" data-status="${esc(a.status)}"><span>${esc(name)}</span><b>${esc(question)}</b><strong>${esc(deskViews.status(a.status,d.kind))}</strong></button>`).join("");
		else grid.innerHTML = `<table class="data-table">
			<thead><tr><th scope="col">Task <small>${metric ? metrics[metric] + " · sum" : "Matches / attempts"}</small></th>${heading.join("")}</tr></thead>
			<tbody>${visible.map(q => {
				const first = q.first;
				const prompt = q.question.replace(/session-([\w]+)-[0-9a-f-]{36}/gi, "[$1]");
				return `<tr data-row-task="${esc(q.task)}"><th scope="row"><button title="${esc(q.question)}" ${first ? `data-row="${esc(first.id)}"` : "disabled"}>
					<code>${esc(q.task)}</code><span>${esc(prompt)}</span></button></th>
					${q.groups.map(g => cell(g,q.task)).join("")}</tr>`;
			}).join("")}</tbody></table>`;
		const unknown = Object.entries(v.totals.unknown ?? {}).map(([m,n]) => `${metrics[m] ?? m} unknown for ${n}`);
		const caveats = [v.totals.excluded ? `${v.totals.excluded} contaminated excluded` : "", ...unknown].filter(Boolean);
		$(".legend",page).innerHTML = study ? `${v.totals.scheduled} checks` :
			`<span>${v.tasks} / ${t.questions} questions</span>${caveats.map(c => `<span data-caveat>${esc(c)}</span>`).join("")}<span class="spacer"></span>
			${v.statuses.map(s =>
				`<span data-status="${esc(s)}"><i></i>${esc(deskViews.status(s,d.kind))}</span>`).join("")}`;
		highlight();
	}
	function revealTask(task) {
		const row = [...grid.querySelectorAll("[data-row-task]")].find(el => el.dataset.rowTask === task);
		if (!row) return;
		row.scrollIntoView({block:"center", inline:"nearest"});
		return row;
	}
	taskPicker.onchange = () => {
		const task = taskPicker.value;
		state.tab = "results";
		showTab();
		if (phone.matches || state.expandedPane) hide();
		const row = revealTask(task);
		const id = row?.dataset.attempt ?? (row && $("[data-row]",row)?.dataset.row);
		if (id) select(id);
		else save();
	};
	function highlight() {
		taskPicker.value = records.get(state.id) ?? "";
		if (taskPicker.selectedIndex < 0) taskPicker.selectedIndex = 0;
		for (const b of grid.querySelectorAll("[data-attempt]")) {
			const id = b.dataset.attempt;
			b.setAttribute("aria-current", id === state.id);
			b.classList.toggle("pinned", pinned(id));
		}
	}
	function showTab() {
		for (const button of shell.querySelectorAll("[data-tab]")) {
			const tab = button.dataset.tab;
			button.setAttribute("aria-pressed", tab === state.tab);
			$("." + (tab === "results" ? "matrix" : tab), page).hidden = tab !== state.tab;
		}
		if (state.tab === "usage") showUsage();
	}

	async function showUsage() {
		const node = $(".usage",page);
		const usage = {...args(), by:["condition"], baseline:undefined, challenger:undefined, limit:500,
			measures:["scheduled","attempted","correct","failed",...available,"possible","uncached"]};
		node.innerHTML = '<p role="status">Reading selection…</p>';
		const marker = node.firstChild;
		const response = await read({arc:d.arc,key:"experiment",args:usage});
		if (!marker.isConnected) return;
		const v = response.value;
		if (v?.status !== "ok" || v.snapshot !== d.snapshot || v.nextOffset != null) {
			node.innerHTML = failure(response, "Selection unavailable. Refresh the experiment.");
			return;
		}
		node.innerHTML = usageTable(v.rows.map(r => ({...r,name:r.condition})),v.tasks)
			+ block("Selection in Arc",binding(response));
	}

	// Keep pinned DOM nodes in place, including their scroll position and open evidence.
	async function loadPane(node, item) {
		const {id, arc} = item;
		const body = $(".pane-body",node);
		const r = await read({arc,key:"observation",args:{id,snapshot:item.snapshot,judge:arc===d.arc?d.judge:undefined}});
		if (!node.isConnected) return;
		const o = r.value;
		if (o?.status !== "ok" || !o.item || o.item.id !== id || o.snapshot !== item.snapshot || (arc === d.arc && o.snapshot !== d.snapshot)) {
			body.innerHTML = o?.item || o?.status === "stale" ? '<p role="alert">The results changed. Refresh before comparing answers.</p>' : failure(r,"Answer unavailable");
			body.insertAdjacentHTML("beforeend",binding(r));
			return;
		}
		const a = o.item.record;
		const reviewable = judging && arc === d.arc && !["pending","missing","unknown","blocked"].includes(a.status);
		const {counterparts=[], success} = arc === d.arc ? o : {};
		const stats = [
			["Points",a.possible == null ? null : (a.points ?? "—") + "/" + a.possible],
			["Opening input",a.opening_input?.toLocaleString("en-US")], ["Requests",a.requests],
			["Time",a.wall_ms == null ? null : (a.wall_ms / 1000).toFixed(2) + " s"],
			["Input",o.input?.toLocaleString("en-US")],
			["Output",a.output_tokens?.toLocaleString("en-US")], ["Asks",a.asks],
			["Est. cost",a.cost_estimate == null ? null : "$" + a.cost_estimate.toFixed(4)],
		].filter(([,v]) => v != null);
		$(".identity",node).innerHTML = `<code>${esc(a.task)}</code> · ${esc(a.condition)} · #${esc(a.run)}`;
		body.innerHTML = `
			${arc !== d.arc ? `<b>${esc(item.title)}</b>` : ""}
			<h2>${esc(o.question)}</h2>
			${deskViews.answer(o)}
			${deskViews.integrityPanel(a)}
			${stats.length ? `<div class="stats">${stats.map(([k,v]) => `<span>${k}<b>${esc(v)}</b></span>`).join("")}</div>` : ""}
			<div class="actions">
				${counterparts.length ? `<select data-peer aria-label="Compare same repeat">
					<option value="">Compare conditions · repeat ${esc(a.run)}</option>
					${counterparts.map(({name,peer}) => `<option value="${esc(peer?.id)}" ${peer ? "" : "disabled"}>${esc(name)} · ${esc(deskViews.status(peer?.status ?? "missing",o.kind))}</option>`).join("")}
				</select>` : ""}
				${reviewable ? '<button data-jump-judgements>Judgements ↓</button>' : ""}
				${success ? `<button data-match>${icon("compare")} Find a success</button>` : ""}

			</div>
			${deskViews.evidence(o)}
			<div data-assessments></div>
			${block("Inspection receipt",binding(r))}`;
		if (reviewable) {
			const section = $("[data-assessments]",node);
			const loaded = showJudgements(section,o,read,refresh);
			$("[data-jump-judgements]",node).onclick = async () => {
				await loaded;
				section.scrollIntoView({block:"start"});
			};
		}
		const other = $("[data-peer]",node);
		if (other) other.onchange = () => {
			const id = other.value;
			other.value = "";
			if (id) select(id,item);
		};
		const compare = $("[data-match]",node);
		if (compare) compare.onclick = () => {
			const match = current.successes[id];
			if (!match) return;
			select(match.id,item,`Substitution · ${a.condition} repeat ${a.run} → ${match.condition} repeat ${match.repeat}`);
		};
		const sections = [...body.querySelectorAll("details")];
		sections.forEach((section,i) => {
			section.open = item.expanded ? item.expanded.includes(i) :
				section.parentElement.classList.contains("evidence") && !!o.trace?.delivered && i === 0;
		});
		const track = new MutationObserver(() => {
			if (!node.isConnected) return;
			item.expanded = sections.flatMap((s,n) => s.open ? [n] : []);
			save();
		});
		sections.forEach(s => track.observe(s,{attributeFilter:["open"]}));
		body.scrollTop = item.top || 0;
		body.onscroll = () => { item.top = body.scrollTop; };
	}
	const mounted = new Map();
	function renderPanes() {
		if (state.id && (state.live?.id !== state.id || state.live.snapshot !== d.snapshot)) state.live = ref(state.id);
		if (state.live && !state.id) delete state.live;
		const items = [...state.pins, ...(state.id && !pinned(state.id) ? [state.live] : [])];
		const hidden = state.hidden || !items.length;
		shell.classList.toggle("closed", hidden);
		shell.classList.toggle("paired", items.length > 1);
		shell.classList.toggle("expanded", !hidden && !!state.expandedPane);
		$("[data-expand]",shell).setAttribute("aria-pressed",!!state.expandedPane);
		$("[data-clear]",shell).hidden = !state.pins.length;
		$("#inspect",page).hidden = !hidden || !items.length;
		if (!state.split) $(".divider",shell).setAttribute("aria-valuenow",items.length > 1 ? 45 : 62);
		for (const [item,node] of mounted) {
			if (!items.includes(item)) {
				node.remove();
				mounted.delete(item);
			}
		}
		items.forEach((item,i) => {
			let node = mounted.get(item);
			if (!node) {
				node = document.createElement("section");
				node.className = "pane";
				node.innerHTML = `<div class="pane-head"><b class="identity">${esc(item.id)}</b>
					<button data-pin>${icon("pin")}<span></span></button>
					<button data-remove title="Close answer" aria-label="Close answer">${icon("close")}</button></div>
					<strong data-substitution style="padding:6px 18px;font-size:12px" hidden></strong>
					<div class="pane-body"><p role="status">Reading the recorded answer…</p></div>`;
				mounted.set(item,node);
				panes.append(node);
				loadPane(node,item);
			}
			if (panes.children[i] !== node) panes.insertBefore(node,panes.children[i]);
			const notice = $("[data-substitution]",node);
			notice.hidden = !(state.substitution && state.id === item.id && item.arc === d.arc);
			notice.textContent = notice.hidden ? "" : state.substitution;
			const held = state.pins.includes(item);
			const pin = $("[data-pin]",node);
			pin.setAttribute("aria-pressed",held);
			$("span", pin).textContent = held ? "Pinned" : "Pin";
			pin.title = held ? "Unpin answer" : "Keep this answer alongside the next selection";
			pin.onclick = () => {
				if (held) {
					state.pins = state.pins.filter(p => p !== item);
					if (!state.id && item.arc === d.arc) {
						state.live = item;
						state.id = item.id;
					}
				} else state.pins.push(item);
				renderPanes();
			};
			$("[data-remove]",node).onclick = () => {
				state.pins = state.pins.filter(p => p !== item);
				if (item.arc === d.arc && item.id === state.id) state.id = null;
				renderPanes();
			};
		});
		highlight();
		save();
	}
	function select(id,hold,substitution) {
		const target = state.pins.find(p => p.arc === d.arc && p.id === id);
		if (id !== state.id || state.hidden) {
			state.focus = id;
			state.scroll = [grid.scrollLeft,grid.scrollTop];
			save();
			history.pushState(null,"",deskLocation(state));
		}
		if (hold && !state.pins.includes(hold)) state.pins.push(hold);
		if (state.hidden && state.id === id && !target) {
			const current = mounted.get(state.live);
			if (current) $(".pane-body",current).scrollTop = 0;
		}
		state.hidden = false;
		state.id = id;
		state.substitution = substitution;
		renderPanes();
		const node = mounted.get(target || state.live);
		if (node) panes.scrollLeft = node.offsetLeft;
		if (phone.matches) $(".panel-bar button",page).focus();
	}
	function hide() {
		state.expandedPane = false;
		state.hidden = true;
		renderPanes();
		const current = $('[aria-current="true"]',grid);
		current?.focus({preventScroll:true});
		if (phone.matches) current?.scrollIntoView({block:"center",inline:"nearest"});
	}
	async function openCount(condition, offset=0, count="attempted") {
		const dialog = $("[data-members]",page);
		if (!dialog.open) dialog.showModal();
		dialog.innerHTML = '<p role="status">Reading members…</p>';
		const marker = dialog.firstChild;
		const members = condition ? current.members : {
			view:"selection",judge:d.judge,snapshot:d.snapshot,unit:study?"judgement":"task",by:current.members.by,measures:[],
		};
		const request = {...members, where:condition ? {...members.where,condition} : {}, count, offset, limit:50};
		const {value:v} = await read({arc:d.arc,key:"experiment",args:request});
		if (!marker.isConnected) return;
		dialog.innerHTML = '<button data-dismiss>Close</button>';
		$("[data-dismiss]",dialog).onclick = () => dialog.close();
		if (v?.status !== "ok") {
			if (v?.status === "stale") dialog.insertAdjacentHTML("beforeend",
				`Stale snapshot. <button data-go="refresh-selection" data-snapshot="${esc(v.snapshot)}">Refresh selection</button>`);
			else dialog.insertAdjacentText("beforeend","Selection unavailable.");
			return;
		}
		dialog.insertAdjacentHTML("beforeend",`<h2>${esc(condition || d.title)} · ${v.groups} ${count === "scheduled" ? "slots" : "attempts"}</h2>
			${v.rows.map(r => `<button style="display:block" data-attempt="${esc(r.id)}" ${r.id ? "" : "disabled"}>${esc(r.task)} · ${esc(r.condition)} #${esc(r.repeat)} · ${esc(r.status)} · ${esc(r.id)}</button>`).join("")}
			<button data-prev ${offset ? "" : "disabled"}>Previous</button><button data-next ${v.nextOffset == null ? "disabled" : ""}>Next</button>`);
		$("[data-prev]",dialog).onclick = () => openCount(condition,offset-50,count);
		$("[data-next]",dialog).onclick = () => openCount(condition,v.nextOffset,count);
		dialog.scrollTop = 0;
	}
	function pair() {
		const columns = state.columns;
		if (!columns.includes(state.basis)) delete state.basis;
		if (study || columns.length < 2) {
			delete state.baseline;
			delete state.challenger;
			return;
		}
		if (!columns.includes(state.baseline)) state.baseline = columns[0];
		if (!columns.includes(state.challenger) || state.baseline === state.challenger)
			state.challenger = columns.find(c => c !== state.baseline);
	}
	async function filter() {
		pair();
		state.query = query.value;
		state.scroll = null;
		grid.scrollTop = 0;
		await renderGrid();
	}
	menu.onchange = () => {
		state.columns = [...menu.querySelectorAll("input:checked")].map(b => b.value);
		filter();
	};
	query.oninput = filter;
	shell.addEventListener("click",async e => {
		if (!menu.contains(e.target)) menu.open = false;
		const b = e.target.closest("button");
		if (!b) return;
		const a = b.dataset;
		if (a.overall) openCount(null,0,a.overall);
		else if (a.openCount) openCount(a.openCount,0,a.count || current.selection.count || "attempted");
		else if (a.attempt || a.row) {
			b.closest("dialog")?.close();
			select(a.attempt || a.row);
		}
		else if (a.sort) {
			const same = state.sort === a.sort;
			state.sort = same && state.ascending ? null : a.sort;
			state.ascending = same && !state.ascending;
			const column = b.closest("th").cellIndex;
			await filter();
			grid.querySelector("thead tr").cells[column].querySelector("button").focus();
		}
		else if (a.scope) {
			state.unit = a.scope === "recurring" ? "task" : current?.unit;
			state.scope = a.scope;
			filter();
		}
		else if (a.tab) { state.tab = a.tab; showTab(); save(); }
		else if ("reset" in a || "resetColumns" in a) {
			state.columns = names;
			if ("reset" in a) { query.value = ""; state.scope = "all"; state.narrowing = {}; state.selection = null; delete state.unit; }
			menu.open = false;
			filter();
		} else if ("hide" in a) hide();
		else if ("expand" in a) { state.expandedPane = !state.expandedPane; renderPanes(); }
		else if ("clear" in a) { state.pins = []; renderPanes(); }
		else if (b.id === "inspect") { state.hidden = false; renderPanes(); }
	});
	page.tabIndex = -1;
	page.onkeydown = e => {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if ($("dialog[open]",shell)) return;
		if (e.key === "Escape") {
			if (menu.open) menu.open = false;
			else if (e.target !== query) hide();
		}
		if (e.key === "/" && e.target !== query && !$(".matrix",page).hidden) {
			e.preventDefault();
			if (phone.matches || state.expandedPane) hide();
			query.focus();
			query.select();
		}
		const cell = e.target.closest("td");
		if (cell && e.key.startsWith("Arrow")) {
			const row = cell.parentNode;
			const buttons = [...row.querySelectorAll("[data-attempt]")];
			const diff = ["ArrowUp","ArrowLeft"].includes(e.key) ? -1 : 1;
			const next = ["ArrowLeft","ArrowRight"].includes(e.key) ? buttons[buttons.indexOf(e.target)+diff] :
				grid.querySelector("table").rows[row.rowIndex + diff]?.cells[cell.cellIndex]?.querySelectorAll("button")[e.target.dataset.index];
			if (next) { e.preventDefault(); next.focus(); }
		}
	};
	pair();
	await renderGrid();
	if (!current || !page.isConnected) return;
	if (state.id === undefined) {
		state.id = study || phone.matches ? null : current.questions.find(q => q.first && !pinned(q.first.id))?.first.id ?? null;
	}
	showTab();
	renderPanes();
	if (state.scroll) grid.scrollTo(...state.scroll);
	if (state.jump) {
		revealTask(state.jump);
		const current = state.pins.find(p => p.arc === d.arc && p.id === state.id) ?? state.live;
		if (current && mounted.has(current)) panes.scrollLeft = mounted.get(current).offsetLeft;
		delete state.jump;
		save();
	}
	const focus = [...grid.querySelectorAll("[data-attempt]")].find(b => b.dataset.attempt === state.focus);
	(focus ?? page).focus({preventScroll:true});
}

function usageTable(conditions, tasks) {
	const fields = [
		["Matches","correct"],["Misses","failed"],["Recorded","attempted"],["Scheduled","scheduled"],
		["Points","points"],["Scheduled points","possible"],["Opening input","opening_input"],["Requests","requests"],["Asks","asks"],["Ask errors","ask_errors"],["Input tokens","input"],["Uncached","uncached"],["Output tokens","output"],
		["Time (s)","wall_ms",v => (v/1000).toFixed(1)],["Est. USD","estimated_usd",v => "$"+v.toFixed(4)],
	];
	return `<table class="data-table"><thead><tr><th>${tasks} selected ${tasks===1 ? "question" : "questions"}</th>${conditions.map(c => `<th title="${esc(c.label)}">${esc(c.name)}</th>`).join("")}</tr></thead>
		<tbody>${fields.filter(([,key]) => conditions.some(c => c[key] != null)).map(([label,key,format]) => `<tr><th>${label}</th>${conditions.map(c =>
			`<td>${c[key] == null ? "—" : `<button data-open-count="${esc(c.name)}" data-count="${key === "possible" ? "scheduled" : ["scheduled","correct","failed"].includes(key) ? key : "attempted"}">${esc(format ? format(c[key]) : c[key].toLocaleString("en-US"))}</button>`}</td>`).join("")}</tr>`).join("")}</tbody></table>
		<p class="note">Input includes cache reads and writes. Time sums recorded attempts. Estimates exclude unknown retries.</p>`;
}

async function showJudgements(node, o, read, refresh) {
	const {arc, item:{id,record}} = o;
	const result = await read({arc,key:"judgement",args:{id}});
	if (!node.isConnected) return;
	if (!Array.isArray(result.value)) {
		node.innerHTML = failure(result,"Judgements unavailable");
		return;
	}
	const original = result.value.find(j=>j.default);
	const names = Object.keys(original?.fields ?? (o.kind==="evaluation" ? record.expected : {answer:null}));
	const choices = ["correct","incorrect","missing","justified abstention"];
	const canScore = original?.key && o.trace?.scorer?.available !== false;
	node.innerHTML = `<h3>Judgements · ${result.value.length}</h3>
		${judgementRows(result.value)}
		<div class="actions">
			<button data-rescore ${canScore?"":"disabled"}>Rescore saved answer</button>
			<button data-again disabled>Run again</button>
			${o.rerunnable ? '<label><input type="checkbox" data-grant> Allow one offline session</label>' : ""}
		</div>
		<form data-review>
			<label>Reviewer<input name="reviewer" required></label>
			${names.map(k=>`<label>${esc(k)}<select required><option value="">Verdict</option>${choices.map(v=>`<option>${v}</option>`).join("")}</select></label>`).join("")}
			<label>Note<textarea name="note" required rows="2"></textarea></label>
			<button class="primary">Save review</button>
		</form><p role="status"></p>`;
	const grant = $("[data-grant]",node);
	const again = $("[data-again]",node);
	if (grant) grant.onchange = () => again.disabled = !grant.checked;
	const form = $("form",node);
	const operation = crypto.randomUUID();
	async function submit(input) {
		const status = $('[role="status"]',node);
		status.textContent = "Saving…";
		const buttons = [...node.querySelectorAll("button:enabled")];
		buttons.forEach(b=>b.disabled=true);
		try {
			const saved = await postRun(input);
			if (!saved.id) throw new Error(saved.error);
			refresh({id:input.again ? saved.id : id,pins:[]});
		} catch (error) {
			status.textContent = String(error);
			buttons.forEach(b=>b.disabled=false);
		}
	}
	$("[data-rescore]",node).onclick = () => submit({action:"rescore",arc,attempt:id,id:operation});
	again.onclick = async () => {
		if (!grant?.checked) return;
		const next = await read({arc,key:"evaluationRun",args:{view:"again",id}});
		if (!next.value) return $('[role="status"]',node).textContent = next.receipt?.error || "Repeat unavailable";
		await submit({action:"evaluate",arc,id:next.value.id,again:id,grant:{maxSessions:1}});
	};
	form.onsubmit = e => {
		e.preventDefault();
		const data = new FormData(form);
		const fields = Object.fromEntries([...form.querySelectorAll("select")].map((el,i)=>[names[i],el.value]));
		submit({action:"review",arc,attempt:id,id:operation,fields,reviewer:data.get("reviewer"),note:data.get("note")});
	};
}

function judgementRows(rows) {
	return rows.map(j=>`<section data-judgement="${esc(j.id)}">
			<b>${esc(j.reviewer || j.key)}${j.default?" · Default":""} · ${j.points}/${j.possible}</b>
			<p>${esc(j.note)}</p>
			${Object.entries(j.fields).map(([name,f])=>`<div>${esc(name)} · ${esc(f.verdict)} · ${f.points}/${f.possible}</div>`).join("")}
			${arcLink(j.id)} · ${timestamp(j.at)}
			${block("Revision and evidence",raw({revision:j.revision,source:j.source,evidence:j.evidence,receipt:j.receipt?.id}))}
		</section>`).join("");
}
