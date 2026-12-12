# 09 · One result, several useful views

A researcher should be able to open a result by itself, compare two results, or inspect it inside a run. Changing its location must not change its meaning. Make this a small property of the implementation. No drag-and-drop editor is required.

## Start from what exists

Trace src/ui/desk.js from discovery through showDesk, compare and observation. Inspect the current experiment, observation, recordedAttempts and spikeGuide representations and [binding matrix](../binding.md). Check which facts are hardcoded in the page, which come from a key and which cannot yet be requested. Resolve ambiguous denominators with 08. Agree on the smallest shared example with 10 before changing declarations.

## Prove composition with real data

- Extract a few independently renderable pieces as needed. Candidates include the experiment question and outcome, a set of attempts, a single answer against its reference, a comparison and an evidence disclosure. The same answer view must work alone, beside another answer and in a newly finished run. A partial or missing observation must not require a fabricated parent experiment.
- Separate loading and navigation from rendering. Pass a piece the relevant result, its identity, evidence references and possible actions. Composing two pieces must not trigger two identical asks, repeat an execution, or quietly merge different snapshots. Keep local display state local. Load heavy evidence on demand.
- Use the same shared operations for the CLI, UI and codemode. Put meaningful aggregation, selection, status and scope in shared results. Keep typography and arrangement in the UI. Show a copyable Arc request and exact CLI equivalent for the current selection. Never put private arguments into shared links.
- Let each experiment describe its conditions. The historical page may have specialised presentation. A new local run must work without testing for step4Spike, an exact number of arms, or the presence of token data. Provide a readable generic fallback and a visible route to all keys. A newly synced representation needs no UI registration.
- Bind execution controls as well as reads. An ordinary ask for a preview, history or status remains harmless. Use the same trusted command path and permissions across clients. A receipt for inspecting a run cannot stand in for the run's own identity.

## Acceptance

In a temporary home, start with historical data and add a second experiment with unfamiliar names, incomplete attempts and no provider usage. Assemble the same answer in three contexts and verify consistent id, status, units, evidence and missing fields. Inspect an unrecognised key from all three clients. Start on one client and recover on another. Use an execution spy to prove zero dispatches on reads and one on an intentional submission. Test stale responses after rapid navigation and errors confined to one section. Preserve earlier discovery and variant checks.

Return a short map from each user question to the supplying operation, rendered places and parity assertion. Explain any remaining experiment-specific branch. Prefer a few ordinary functions over a new universal UI schema.
