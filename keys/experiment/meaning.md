Eval Desk · Select, measure and compare records with {view:"selection"}. Use {} for the full experiment. Open one id with observation.
Selection
Start with all columns and tasks, or give columns (ordered condition names), tasks (task IDs) and query (case-insensitive text, model, cell or observation ID). The result names its unit and predicate. predicate.conditions is the set tested, columns the set retained. A null tasks restriction means every task in this snapshot.

- unit:"task" retains every visible slot of each matching task. Scope all is the default. Scope recurring requires at least two scheduled repeats and a miss on every one in a single condition. Mixed needs a match and a miss. Failed needs any miss. Give basis to test just one visible condition. A cell or ID hit keeps its task.
- unit:"attempt" selects recorded attempts individually. Scope failed alone defaults to this unit. Scope all includes successes. An ID or cell search now narrows to matching attempts.
- Studies select unit:"judgement". Scope review keeps non-pass findings, including unresolved checks. There is no overall correctness score.

Group with by, an ordered subset of task, condition, repeat, status and id. Use [] for one group. Default by is ["condition"], or [] for comparison. Pass measures as a list. Example:
{"view":"selection","scope":"recurring","basis":"P/H2","columns":["P/H2","C/H2"],"measures":["correct","attempted"]}

Comparison
Give distinct visible baseline and challenger names. Each comparison measure gives both totals, unit, direction and difference (challenger minus baseline). A reason replaces the difference with null on absent or unfinished slots, unequal task/repeat coverage or unknown totals. The pair does not filter the selection. Use columns to restrict the records to a pair. Group by task to see each reversal. Repeat numbers do not prove matched seeds.
{"view":"selection","columns":["C/H2","C/H3"],"baseline":"C/H2","challenger":"C/H3","by":["task"],"measures":["input"]}

Open and share
Reuse selection as the arguments to experiment on the same arc. It includes the snapshot. A changed snapshot returns stale without rows. Remove snapshot only for an intentional refresh. A desk URL ends in #/desk/<encoded arc>?selection=<encodeURIComponent(JSON.stringify(selection))>. Shared links include search text. The grid shows the selected records across conditions. grid:true adds the full matrix for that display.

Use members as the next arguments to list slots, or {...members,where:row.where} for a group. Add count:"correct", "failed", "errors", "attempted" or "scheduled" for that count's contributors. Narrowing happens after the scope test. The default scheduled includes null IDs for missing slots. Open observation with {id,snapshot}. Order follows task schedule, selected column order and ascending repeat. Continue with {...selection,offset:nextOffset} until nextOffset is null. Limit defaults to 50 and ranges from 1 to 500. Only rows are paged. Totals, groups and tasks cover the selection.

Measures
Scheduled counts planned slots. Attempted counts recorded results including execution errors. Correct counts reference matches. Failed counts misses including abstentions and execution errors. Errors counts execution errors alone. These come from each slot's status and recorded verdict. Pending, missing and unresolved slots do not count as attempts.
Points sums recorded field credit. Possible sums scheduled fields. Usage comes from the attempt log or evaluationRun's provider response summaries. Input sums uncached, cache-read and cache-write tokens once. Uncached counts input without cache. Opening_input covers the first request. Output counts output tokens including reasoning. Requests counts model requests. Asks and ask_errors count recorded Arc asks and their errors. Wall_ms sums elapsed milliseconds. Estimated_usd sums API-equivalent estimates, not actual bills. Missing components or no records give null for sums, and unknown names each such measure with the number of attempts it is missing. An attempt without a trace, or with provider requests that left no response, has unknown usage. Compare attempted with scheduled before interpreting a sum.
Integrity
Each evaluation attempt carries integrity (ok, red or unknown, with reasons) from evaluationRun {view:"verify"}. A contaminated attempt saw a reference value before it acted. It stays visible but is left out of every count except scheduled, and rows report excluded. Pass contaminated:"include" to count it.

Full grid
evaluation identifies the shared goal by id, title and goal. An experiment is one arc under that goal. A task is one question or check within the experiment, identified by (arc, task). Conditions and repeats are attempts on that task.
The question, explanation, state, snapshot, conditions, totals and questions cover this one experiment. Each group holds scheduled repeats with stable observation ids and totals for that task and condition. A null slot has no record. Open an observation with {id}. Match arc and snapshot before comparing results.
Optional left and right are distinct condition names. The first two are selected by default. pairTotals covers the selection before filtering. rows applies query (question, project, task, model, cell or attempt id) and scope ("failed", "recurring" or "all"). visible gives the matching rows’ scheduled, recorded and correct attempt counts per selected condition. scopeCounts counts questions after query. The default is failed for historical runs, all otherwise. Recurring means a condition missed every scheduled repeat, with at least two repeats.

Judges
The default uses the original scorer at the attempt's definition revision. Set judge to a reviewer name, a scorer key or its exact key@source entry in judges. Use the latest matching judgement on each attempt and the original elsewhere. Include disagreement in measures or use count:"disagreement" for attempts where field verdicts differ. A review never replaces the original judgement.
