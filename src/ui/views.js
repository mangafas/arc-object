// Render a value in isolation. The caller supplies navigation and any actions.
var deskViews = (() => {
	const esc = value => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
	const text = value => `<pre>${esc(typeof value === "string" ? value : JSON.stringify(value, null, 2))}</pre>`;
	const list = items => items?.length ? `<ul>${items.map(v => `<li>${esc(v)}</li>`).join("")}</ul>` : "";
	const details = (title, body) => `<details><summary>${esc(title)}</summary>${body}</details>`;
	const meta = pairs => `<dl>${Object.entries(pairs).map(([k,v]) =>
		`<dt>${esc(k)}</dt><dd>${esc(v ?? "Unknown")}</dd>`).join("")}</dl>`;

	function status(value, kind) {
		const labels = {
			correct: kind === "study" ? "Pass" : "Matched",
			incorrect: kind === "study" ? "Fail" : "Incorrect answer",
			abstained: "Declined to answer", error: "Execution error", missing: "Missing record",
			pending: "Pending", inconclusive: "Inconclusive", pass: "Pass", fail: "Fail",
			partial: "Partial", invalid: "Invalid submission", blocked: "Blocked", unknown: "Unknown",
		};
		return Object.hasOwn(labels, value) ? labels[value] : "Unrated";
	}

	function outcome({kind, totals: t, outcome}) {
		if (kind === "study") return `<p class="outcome"><strong>${esc(outcome ?? `${t.scheduled} checks`)}</strong></p>`;
		const count = t.attempted;
		const unit = t.errors ? "attempt" : "answer";
		const headline = count ? `${t.correct} of ${count} ${unit}${count === 1 ? "" : "s"} matched` : "No answers recorded";
		const misses = t.failed ? `${t.failed} missed across ${t.missedQuestions} ${t.missedQuestions === 1 ? "question" : "questions"}.` : "";
		const errors = t.errors ? ` Includes ${t.errors} execution ${t.errors === 1 ? "error" : "errors"}.` : "";
		const incomplete = count < t.scheduled ? ` ${count} of ${t.scheduled} scheduled attempts recorded.` : "";
		return `<p class="outcome"><strong>${esc(headline)}</strong> <span>${esc(misses + errors + incomplete)}</span></p>`;
	}

	function answer({kind, item, condition, trace}) {
		if (!item?.record) return '<section class="answer" data-status="missing">Missing record</section>';
		const r = item.record;
		const study = kind === "study";
		const field = (name, value) => `<div><b>${name}</b>${text(value)}</div>`;
		const observed = r.answer ?? (study ? "No observation recorded" : "No answer recorded");
		const expected = r.expected ?? "No reference recorded";
		return `<section class="answer" data-id="${esc(item.id)}" data-kind="${esc(kind)}" data-status="${esc(r.status)}">
			<h3>${esc(condition?.label ?? r.condition ?? r.task)}${!study && r.run ? " · Repeat " + esc(r.run) : ""}</h3>
			${condition?.description ? `<p class="description">${esc(condition.description)}</p>` : ""}
			${kind === "historical" && trace?.status === "unavailable" ? `<p class="gap">Trace unavailable · The condition describes the plan. Actual delivery cannot be verified. ${esc(trace.gap)}</p>` : ""}
			<p class="verdict">${esc(status(r.status, kind))}</p>
			<div class="answers">${field(study ? "Criterion" : "Expected", expected)}${field(study ? "Observation" : "Observed", observed)}</div>
			${r.error ? `<p class="bad">${esc(r.error)}</p>` : ""}
			${r.ask_errors ? `<p>Tool requests with errors · ${esc(r.ask_errors)}</p>` : ""}
			${r.dissent ? `<p><b>Reviewer disagreement</b> ${esc(r.dissent)}</p>` : ""}
			${study && r.evidence?.length ? "<b>Evidence</b>" + list(r.evidence) : ""}
			${study && trace?.gap ? `<p class="gap">${esc(trace.gap)}</p>` : ""}
		</section>`;
	}

	function historical(data) {
		const {trace: t, item, replay} = data;
		const r = item.record;
		const values = items => items?.join(", ") || (items ? "None" : "Unknown");
		const history = t.status !== "ok" ? "" : `
			${t.delivered != null ? `
				<h3>Delivered context · Pi entry ${esc(t.systemEntry)}</h3>
				<p>${esc(t.instruction)}</p>${text(t.delivered)}
				<h3>Final text · Pi entry ${esc(t.answerEntry)}</h3>${text(t.final)}` :
				`<p>Answer entry ${esc(t.answerEntry)} · Tool entries ${esc(values(t.toolEntries))}</p>`}
			${meta({"Keys shown": values(t.shownKeys), Tools: values(t.tools), "Prompt SHA-256": t.promptSha256})}
			${details(`Historical asks · ${t.asks.length} of ${t.askCount}`,
				t.asks.map(a => `<p>#${esc(a.seq)} · <b>${esc(a.key)}</b> · ${a.delivery ? "delivery" : "ask"} ${a.variant ? "· variant" : ""} · ${esc(a.status)}<br><code>${esc(a.source)}</code></p>`).join(""))}`;
		return `${history ? details("What the model received", history) : ""}
			${details("Provenance & run log", meta({
				Attempt: item.id, Condition: r.condition, Model: r.model, "Held arcs": data.held,
				Asks: r.asks, "Ask errors": r.ask_errors, Deliveries: r.asks_delivered, Scoring: t.scorer.method,
				Importer: data.importer, Log: data.source + " · line " + item.line,
				"Log SHA-256": data.digest, "Line SHA-256": item.sha256, Tasks: data.task_source,
				"Tasks SHA-256": data.task_digest, Scorer: t.scorer.path + (t.scorer.available ? "" : " (unavailable)"),
				"Scorer SHA-256": t.scorer.sha256, "Pi archive": t.log?.path, "Pi SHA-256": t.log?.sha256,
				Receipts: t.receipts?.path, "Receipt SHA-256": t.receipts?.sha256,
			}) + text(r))}
			${details("Inputs & requirements", `<code>${esc(replay.case)}</code>
				<h3>Local rescore</h3>${esc(replay.rescore)}
				<h3>Fresh model call</h3>${esc(replay.rerun)}
				${text(replay.inputs)}${list(replay.requires)}<h3>Unknowns</h3>${list(replay.unknown)}`)}`;
	}

	function evidence(data) {
		const {item, trace, kind} = data;
		const r = item?.record;
		if (!r) return '<p class="gap">No evidence recorded.</p>';
		const gap = kind === "study" || (kind === "historical" && trace?.status === "unavailable") || !trace?.gap ? "" : `<p class="gap">${esc(trace.gap)}</p>`;
		const body = kind === "historical" && trace?.scorer && data.replay ? historical(data) :
			(kind === "local" ? list(r.evidence) : "") + details("Provenance & record", meta({
				Identity: item.id, Source: data.source, Snapshot: data.snapshot,
			}) + text(r));
		return `<section class="evidence">${gap}${body}</section>`;
	}

	// Verification of the saved record: red (changed, or contaminated), unknown (unverifiable), or ok.
	function integrity(a) {
		const v = a?.integrity;
		if (!v || v.state === "ok") return "";
		return (a.excluded ? "Contaminated, excluded from measures" : v.state === "red" ? "Evidence red" : "Evidence unknown")
			+ ": " + v.reasons.map(r => r.code).join(", ");
	}
	function integrityPanel(r) {
		const v = r?.integrity;
		if (!v || v.state === "ok") return "";
		const title = r.excluded ? "Contaminated · excluded from measures by default" : v.state === "red" ? "Evidence red" : "Evidence unknown";
		return `<div class="integrity" data-integrity="${esc(r.excluded ? "contaminated" : v.state)}" role="note"><b>${esc(title)}</b>
			<ul>${v.reasons.map(x => `<li><code>${esc(x.code)}</code> ${esc(x.detail)}</li>`).join("")}</ul></div>`;
	}

	return {answer, evidence, integrity, integrityPanel, outcome, status};
})();
