# 04 · Make the desk easy to investigate

Open the local UI cold. Within one screen a researcher should see what ran recently, what changed and where something failed. Make the next click obvious. Use the existing Arc page and server where practical. The desk must keep working after the next import without generating a page per experiment.

## Primary journey

1. **Find.** Start with a compact list of experiments and recent activity. Search by question, project, model or id. Show status, attempt coverage and the observation time. Keep rare filters tucked away. Make interrupted and incomplete work visible.
2. **Compare.** Pick two conditions. Align shared tasks, expose missing pairs and show correct over attempted and scheduled, tokens, elapsed time and cost basis. Show a small coverage versus context plot only where it helps. Every point opens the matching rows. Keep the same values accessible in a table.
3. **Investigate.** Select a discrepancy. Place expected and observed output together, followed by the scorer, model, prompt version, available keys, actual asks and evidence. Reveal long content on demand. Explain gaps locally. Separate recorded data from a researcher's judgement.
4. **Continue.** Offer a replay preview with changed inputs, missing dependencies, expected spend and a clear distinction between local rescoring and a fresh model call. Return to the same investigation after navigation, refresh or cancellation.

## The binding is part of the design

Use the shared discovery and execution paths in 02. Give every subject a visible route to all listed representations, including unfamiliar keys. Provide readable labels, ordinary controls for understood arguments, structured fallback for unknown ones, visible receipts and a way to copy equivalent CLI and Arc requests. Keep technical details behind a disclosure. Nobody should need to type JSON for the primary journey. Respect scope when showing evidence or copying commands.

## Acceptance

Have a fresh user or browser agent find a recurring failure, identify the affected attempts, compare a second condition and recover the exact evidence without a walkthrough. Record wrong turns. Verify a newly synced key appears, narrow and wide layouts, keyboard navigation, focus after drill-down, back/forward state, long ids, huge traces, unavailable data and interrupted jobs. Render historical output as untrusted text. Return browser checks and screenshots of the journey, plus failures. Screenshots alone cannot prove parity.
