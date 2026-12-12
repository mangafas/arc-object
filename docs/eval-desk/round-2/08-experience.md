# 08 · Make the first minute understandable

**User feedback** — “I don’t understand what is going on.” Treat the prior browser pass as evidence that the controls function. Start over on the order in which information appears.

Open the current desk yourself. Look at src/ui/desk.js, the actual data and the saved comparison. A visitor currently meets Step 4, P/H2, C/H2, several denominators and rows of ticks before learning what the experiment asked. Record where meaning is lost. Try two substantially different arrangements using the same evidence. Pick one and implement it. Keep the alternative as a short rationale or local sketch.

## One possible walk through the product

**Experiments.** Give each experiment a human question, when it ran, its state and one meaningful outcome. With one experiment, go straight to its story. With several, make switching obvious. Keep starting a new local run easy to find. A returning user can pick up unfinished work.

**What happened?** For the historical experiment a possible heading is “How did the way we gave the model information affect its answers?” Show “344 of 360 answers matched” and “16 missed across 6 questions” from the live result. Explain that the same questions ran several times under different conditions. Make “See the 6 questions” the natural next action. A reader must know whether the numbers describe attempts, questions or a selected pair. Never infer cause from a difference.

**What went wrong?** Lead with the original question, expected answer and actual response. Distinguish an incorrect answer, a refusal to guess, a tool error and a missing record. Let the reader compare a successful attempt on that question. Show what differed in plain language. Put what the model received, how we know, and what is unavailable one step deeper.

**Compare when requested.** Use names such as “Answers supplied up front” and “Model could run code” with a short description of what each could see. Derive labels from verified condition metadata. Keep P/H2 and C/H2 available in details. Explain the comparison population. Put token counts, time and cost behind a focused comparison. Avoid implying that the 16 failures belong to every selected pair.

**Run and return.** Let a person start from an existing question or experiment. Distinguish viewing a result, checking the saved answer again and generating a new attempt. Show scope, provider, expected work, limits and side effects before starting. Label the local scripted provider plainly. On return, make it obvious what finished, failed, stopped or needs attention. Keep the original attempt intact.

## Design constraints and acceptance

- Give each view one main question and one obvious next step. Use type, whitespace and ordinary links before adding controls. Keep technical ids, receipt hashes, raw JSON and copying commands in accessible details. Do not hide uncertainty, missing evidence or irreversible effects there.
- Use the parts supplied by 09. Let a simple list or sentence stand alone. Avoid a permanent wall of cards, badges, tab strips and competing charts. No mandatory tutorial or glossary. Everything in the CLI remains reachable.
- Test long questions, no data, missing archive, loading, a failed run, many attempts and a brand-new key. Verify keyboard use, focus, screen reader labels, narrow screens, back, refresh and safe rendering of historical output. A new run must never start on page load.
- Deliver the live journey, browser tests, before/after captures, and a list of what moved or disappeared and how it remains reachable. Hand off to 11 without coaching readers. The proposed wording is illustrative. Compute every number and adapt the language to the selected experiment.
