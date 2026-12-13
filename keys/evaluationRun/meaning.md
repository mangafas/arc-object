Preview with {}. For configured evals use {view:"schedule",condition?,question?,repeat?} for exact inputs. Read saved runs with {view:"list"} or {id,view:"summary"}.
Only dispatch an authorized schedule input unchanged through tools.arc_run({input}). Replay returns saved state. An interrupted slot needs an explicit resume or abandonment. Frozen studies are read-only.
Use {id,view:"attempt"} for ungraded evidence and {id,view:"grade"} for the separate scorer record. The default view lists driver fields.
Use experiment with {view:"selection"} to count unstarted slots too. All asks here are read-only. Run commands can use a real provider.

Inspect saved attempts without dispatching a model. All indices start at zero.

- {view:"list"} lists summaries. {id, view:"summary"} reads one. Missing measurements are null. Input includes cache reads and writes once. Output includes reasoning. Estimated USD uses the provider catalog. Counts cover the answering session only.
- {id, view:"compare", other} gives both summaries and deltas (other minus id). Check mismatches when deltas are null. Universe and handle form may vary.
- {id, view:"submission"} returns arguments to pass directly to score. Preserve the original grade and compare its revision and scorer source fingerprint before interpreting a rescore.
- {id, view:"action", index} gives a tool call, arguments and result in completion order. An inner ask links to its receipt and parent codemode call. Tool errors count outer failures. Ask errors count failed or refused asks.
- {id, view:"request", index} shows Pi's text, calls, tools and sections before generation. Tool result IDs match the outer calls. Only the script's returned output enters that result.
- {id, view:"payload", index} gives the tool outputs in a prepared Responses API body and the matching request index. Call IDs omit Pi's suffix after the pipe. Payloads can repeat prior outputs and are observed before transport. Older attempts have no trace.

Use {view:"grades"} for the saved score receipts. Ask judgement with {id} for subsequent assessments. To repeat a configurable attempt, read {view:"again",id} and authorize the returned slot under a new grant. For a local offline repeat use {"action":"evaluate","arc":"<evaluation>","again":"<saved id>","id":"<new slot id>","grant":{"maxSessions":1}}. A rescore reads the saved answer without a provider request.

Verify with {view:"verify"} before trusting a number. Each saved attempt returns state ok, red or unknown with reasons. Red covers a record, trace or judgement that differs from its seal, a cached summary that differs from usage derived from responses, a changed snapshot input, or a reference value in the prompt, opening context or inline material (contaminated). Unknown covers a missing record or trace, an unsealed record, provider requests without a response, a missing scorer source, or snapshot inputs without a snapshotRoot. Add {snapshotRoot:"<dir>"} to check snapshot inputs. Unknown is never ok and never a zero. Values reached through tool results are allowed.
An attempt arc, attempt.<evaluation>.<id>, gives the sealed record with {} and its trace with {view:"trace"}. Its two seal receipts are linked about it. Frozen published attempts are read from the tracked evidence folder.

