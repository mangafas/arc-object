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

function scheduleRows(data, columns, query) {
	const needle = query.trim().toLowerCase();
	const shared = [data.title, data.arc, ...data.models];
	const rows = [];
	for (const q of data.questions) {
		const groups = q.groups.filter(g => columns.includes(g.name));
		const attempts = groups.flatMap(g => g.attempts.filter(Boolean));
		const search = [...shared, q.task, q.question, ...attempts.map(a => a.id)];
		if (!search.join(" ").toLowerCase().includes(needle)) continue;
		rows.push({...q, groups, attempts, recurring:groups.some(g => g.recurring),
			failed:groups.reduce((n,g) => n + g.failed, 0)});
	}
	return rows;
}

function mountWorkspace(page, {data:d, state, save, work, guide, read, issues}) {
	const shell = $(".shell", page);
	const study = d.kind === "study";
	const phone = matchMedia("(max-width: 760px)");
	const names = d.conditions.map(c => c.name);
	const t = d.totals;
	state.columns = names.filter(name => state.columns?.includes(name));
	if (!state.columns.length) state.columns = names;
	state.scope ??= "all";
	state.pins ??= [];
	state.query ??= "";
	state.tab ??= "results";
	const metrics = {wall_ms:"Time", estimated_usd:"Est. cost", input:"Input tokens", output:"Output tokens", ask_errors:"Ask errors"};
	const available = Object.keys(metrics).filter(k => t[k] != null);
	const format = v => {
		if (v == null) return "—";
		if (state.metric === "wall_ms") return (v / 1000).toFixed(1) + "s";
		if (state.metric === "estimated_usd") return "$" + v.toFixed(4);
		return v.toLocaleString("en-US");
	};
	const records = new Map();
	for (const q of d.questions) for (const g of q.groups) for (const a of g.attempts) {
		if (a) records.set(a.id, {q, g, a});
	}
	const ref = id => ({arc:d.arc, id, snapshot:d.snapshot, title:d.title});
	const pinned = id => state.pins.some(p => p.arc === d.arc && p.id === id);
	if (state.id === undefined) {
		state.id = study || phone.matches ? null : [...records.keys()].find(id => !pinned(id)) ?? null;
	}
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
				`<h1><strong>${t.attempted ? (100*t.correct/t.attempted).toFixed(1) + "%" : "—"}</strong> matched</h1>
				<span>${esc(t.correct)} / ${esc(t.attempted)} ${t.errors ? "attempts" : "answers"}</span>
				<span class="miss">${esc(t.failed)} misses · ${esc(t.missedQuestions)} questions</span>
				${t.scheduled !== t.attempted ? `<span>${t.attempted} of ${t.scheduled} scheduled attempts recorded</span>` : ""}
				<span class="spacer"></span><code>${esc(d.models.join(", ") || "Local script")}</code>`}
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
				<div class="table-scroll"></div>
				<div class="legend"></div>
			</div>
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
	const grid = $(".table-scroll",page);
	grid.style.setProperty("--rows", Math.max(1,d.questions.length));
	const panes = $(".panes",page);
	const menu = $(".column-menu",page);
	const query = $("#query",page);
	grid.onscroll = () => { state.scroll = [grid.scrollLeft,grid.scrollTop]; };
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
		const label = [task,condition.label,"repeat " + a.run,status].join(" · ");
		const glyph = {correct:"✓", incorrect:"×", abstained:"−", error:"!", pending:"·"}[a.status] ?? "?";
		return `<button class="mark" data-status="${esc(a.status)}" data-attempt="${esc(a.id)}" data-index="${index}" aria-label="${esc(label)}" title="${esc(label)}">${glyph}</button>`;
	}
	function renderGrid() {
		const rows = scheduleRows(d,state.columns,state.query);
		const conditions = d.conditions.filter(c => state.columns.includes(c.name));

		const sides = {all:rows, failed:rows.filter(q => q.failed), recurring:rows.filter(q => q.recurring)};
		if (study) {
			const findings = rows.flatMap(q => q.attempts.map(a => records.get(a.id)));
			findings.sort((x,y) => Number(x.a.status === "pass") - Number(y.a.status === "pass"));
			sides.all = findings;
			sides.review = findings.filter(x => x.a.status !== "pass");
		}
		for (const b of page.querySelectorAll("[data-scope]")) {
			const scope = b.dataset.scope;
			b.setAttribute("aria-pressed", scope === state.scope);
			$("span", b).textContent = sides[scope].length;
		}
		for (const box of menu.querySelectorAll("input")) {
			box.checked = state.columns.includes(box.value);
			box.disabled = box.checked && state.columns.length === 1;
		}
		$("summary",menu).classList.toggle("active",state.columns.length !== names.length);
		const visible = sides[state.scope] ?? sides.all;
		const metric = state.metric;
		const sort = conditions.findIndex(c => c.name === state.sort);
		const value = g => g[metric || "failed"];
		if (sort >= 0 && !study) visible.sort((a,b) => {
			const x = value(a.groups[sort]), y = value(b.groups[sort]);
			return x == null || y == null ? Number(x == null) - Number(y == null) : (state.ascending ? x-y : y-x);
		});
		const max = metric ? visible.reduce((n,q) => Math.max(n,...q.groups.map(g => value(g) ?? 0)),0) : 0;
		const heading = study ? [] : conditions.map((c,i) => {
			const groups = visible.map(q => q.groups.find(g => g.name === c.name));
			const attempted = groups.reduce((n,g) => n + g.attempted,0);
			const matches = groups.flatMap(g => g.attempts).filter(a => a?.correct).length;
			const active = sort === i;
			const metricTotal = groups.some(g => value(g) == null && g.attempted) ? null : groups.reduce((n,g) => n + (value(g) ?? 0),0);
			const total = metric ? format(attempted ? metricTotal : null) : matches + "/" + attempted;
			return `<th scope="col" aria-sort="${active ? (state.ascending ? "ascending" : "descending") : "none"}">
				<button data-sort="${esc(c.name)}" title="${esc(c.label)} · Sort by ${metrics[metric] || "misses"}">${esc(c.name)}${active ? state.ascending ? " ↑" : " ↓" : ""}</button><small>${total}</small></th>`;
		});
		const cell = (g,task) => {
			const marks = g.attempts.map((a,i) => mark(a,g,task,i)).join("");
			const width = max ? 100 * (value(g) ?? 0) / max : 0;
			const amount = metric ? `<div class="amount" style="--bar:${width}%">${format(value(g))}</div>` : "";
			return `<td>${amount}<div class="marks">${marks || "—"}</div></td>`;
		};
		grid.classList.toggle("measured", !!metric);
		if (!visible.length) grid.innerHTML = '<p class="no-results">No matching questions. <button data-reset>Show all questions</button></p>';
		else if (study) grid.innerHTML = visible.map(({a,q,g}) =>
			`<button class="finding" data-attempt="${esc(a.id)}" data-status="${esc(a.status)}"><span>${esc(g.name)}</span><b>${esc(q.question)}</b><strong>${esc(deskViews.status(a.status,d.kind))}</strong></button>`).join("");
		else grid.innerHTML = `<table class="data-table">
			<thead><tr><th scope="col">Task <small>${metric ? metrics[metric] + " · sum" : "Matches / attempts"}</small></th>${heading.join("")}</tr></thead>
			<tbody>${visible.map(q => {
				const first = q.attempts.find(a => a.correct === false || a.status === "error") ?? q.attempts[0];
				const prompt = q.question.replace(/session-([\w]+)-[0-9a-f-]{36}/gi, "[$1]");
				return `<tr><th scope="row"><button title="${esc(q.question)}" ${first ? `data-row="${esc(first.id)}"` : "disabled"}>
					<code>${esc(q.task)}</code><span>${esc(prompt)}</span></button></th>
					${q.groups.map(g => cell(g,q.task)).join("")}</tr>`;
			}).join("")}</tbody></table>`;
		$(".legend",page).innerHTML = study ? `${visible.length} checks` :
			`<span>${visible.length} / ${t.questions} questions</span><span class="spacer"></span>
			${[...new Set(visible.flatMap(q => q.groups.flatMap(g => g.attempts.map(a => a?.status || "missing"))))].sort().map(s =>
				`<span data-status="${esc(s)}"><i></i>${esc(deskViews.status(s,d.kind))}</span>`).join("")}`;
		highlight();
	}
	function highlight() {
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
		if (state.tab === "usage") $(".usage",page).innerHTML = usageTable(d,state.columns);
	}

	// Keep pinned DOM nodes in place, including their scroll position and open evidence.
	async function loadPane(node, item) {
		const {id, arc} = item;
		const body = $(".pane-body",node);
		const r = await read({arc,key:"observation",args:{id}});
		if (!node.isConnected) return;
		const o = r.value;
		if (o?.status !== "ok" || !o.item || o.item.id !== id || o.snapshot !== item.snapshot || (arc === d.arc && o.snapshot !== d.snapshot)) {
			body.innerHTML = o?.item ? '<p role="alert">The results changed. Refresh before comparing answers.</p>' : failure(r,"Answer unavailable");
			body.insertAdjacentHTML("beforeend",binding(r));
			return;
		}
		const a = o.item.record;
		const q = arc === d.arc && records.get(id)?.q;
		const peers = q && a.correct === false && o.kind !== "study" ? q.groups.filter(g => g.attempts.some(a => a?.correct)) : [];
		const stats = [
			["Time",a.wall_ms == null ? null : (a.wall_ms / 1000).toFixed(2) + " s"],
			["Input",a.input_tokens == null ? null : (a.input_tokens + (a.cached_tokens ?? 0) + (a.cache_write_tokens ?? 0)).toLocaleString("en-US")],
			["Output",a.output_tokens?.toLocaleString("en-US")], ["Asks",a.asks],
			["Est. cost",a.cost_estimate == null ? null : "$" + a.cost_estimate.toFixed(4)],
		].filter(([,v]) => v != null);
		$(".identity",node).innerHTML = `<code>${esc(a.task)}</code> · ${esc(a.condition)} · #${esc(a.run)}`;
		body.innerHTML = `
			${arc !== d.arc ? `<b>${esc(item.title)}</b>` : ""}
			<h2>${esc(o.question)}</h2>
			${deskViews.answer(o)}
			${stats.length ? `<div class="stats">${stats.map(([k,v]) => `<span>${k}<b>${esc(v)}</b></span>`).join("")}</div>` : ""}
			<div class="actions">
				${peers.length ? `<button data-match>${icon("compare")} Compare with a match</button>` : ""}
				${work && o.kind === "historical" && arc === d.arc ? `<button data-go="rescore" data-id="${esc(id)}">Rescore</button>` : ""}
			</div>
			${deskViews.evidence(o)}
			${block("Inspection receipt",binding(r))}`;
		const compare = $("[data-match]",node);
		if (compare) compare.onclick = () => {
			const group = peers.find(g => state.columns.includes(g.name) && g.name !== a.condition) ?? peers[0];
			const match = group.attempts.find(b => b?.correct && b.run === a.run) ?? group.attempts.find(b => b?.correct);
			select(match.id,item);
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
					<div class="pane-body"><p role="status">Reading the recorded answer…</p></div>`;
				mounted.set(item,node);
				panes.append(node);
				loadPane(node,item);
			}
			if (panes.children[i] !== node) panes.insertBefore(node,panes.children[i]);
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
	function select(id,hold) {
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
		renderPanes();
		const node = mounted.get(target || state.live);
		if (node) panes.scrollLeft = node.offsetLeft;
		if (phone.matches) $(".panel-bar button",page).focus();
	}
	function hide() {
		state.expandedPane = false;
		state.hidden = true;
		renderPanes();
		$('[aria-current="true"]',grid)?.focus({preventScroll:true});
	}
	function filter() {
		state.query = query.value;
		state.scroll = null;
		grid.scrollTop = 0;
		renderGrid();
		save();
	}
	menu.onchange = () => {
		state.columns = [...menu.querySelectorAll("input:checked")].map(b => b.value);
		filter();
	};
	query.oninput = filter;
	shell.addEventListener("click",e => {
		if (!menu.contains(e.target)) menu.open = false;
		const b = e.target.closest("button");
		if (!b) return;
		const a = b.dataset;
		if (a.attempt || a.row) select(a.attempt || a.row);
		else if (a.sort) {
			const same = state.sort === a.sort;
			state.sort = same && state.ascending ? null : a.sort;
			state.ascending = same && !state.ascending;
			const column = b.closest("th").cellIndex;
			filter();
			grid.querySelector("thead tr").cells[column].querySelector("button").focus();
		}
		else if (a.scope) { state.scope = a.scope; filter(); }
		else if (a.tab) { state.tab = a.tab; showTab(); save(); }
		else if ("reset" in a || "resetColumns" in a) {
			state.columns = names;
			if ("reset" in a) { query.value = ""; state.scope = "all"; }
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
	renderGrid();
	showTab();
	renderPanes();
	if (state.scroll) grid.scrollTo(...state.scroll);
	const focus = [...grid.querySelectorAll("[data-attempt]")].find(b => b.dataset.attempt === state.focus);
	(focus ?? page).focus({preventScroll:true});
}

function usageTable(d, columns) {
	const conditions = d.conditions.filter(c => columns.includes(c.name));
	const fields = [
		["Matches","correct"],["Misses","failed"],["Recorded","attempted"],["Scheduled","scheduled"],
		["Ask errors","ask_errors"],["Input tokens","input"],["Uncached","uncached"],["Output tokens","output"],
		["Time (s)","wall_ms",v => (v/1000).toFixed(1)],["Est. USD","estimated_usd",v => "$"+v.toFixed(4)],
	];
	return `<table class="data-table"><thead><tr><th>All questions</th>${conditions.map(c => `<th title="${esc(c.label)}">${esc(c.name)}</th>`).join("")}</tr></thead>
		<tbody>${fields.map(([label,key,format]) => `<tr><th>${label}</th>${conditions.map(c =>
			`<td>${c[key] == null ? "—" : esc(format ? format(c[key]) : c[key].toLocaleString("en-US"))}</td>`).join("")}</tr>`).join("")}</tbody></table>
		<p class="note">Input includes cache reads and writes. Time sums recorded attempts. Estimates exclude unknown retries.</p>`;
}
