Give me one question a colleague would struggle to answer from memory. What would you need to see to answer it correctly today? Trace it to the original files, rows or computation. Keep the evidence there.

Pick an id for the thing the colleague cares about. Reuse it if it already exists. Write down the judgement a stranger would lack, including any tempting inference that would be wrong. Give changing facts their own keys. For example, a desk's mandate can explain which positions count, while a scoped query returns today's positions. A calculation can take those rows as arguments. Keep the units and assumptions visible in the key's meaning.

When the project already computes answers, follow a request from the screen to the underlying function. Check what the screen filters out. If the same word names two different quantities, preserve both scopes and make the distinction visible in the legend. Give the next agent a way to call the original computation with new inputs. A link to its source alone leaves the agent to rebuild it. Try the project's own interpreter and a narrow JSON adapter before rewriting any maths. Keep provenance checks intact. Verify against a case where the scopes disagree.

Ask arcAuthor for draftUniverse with no args for a runnable starting point, or ask draftUniverse for markdown for the input contract. Supply your own subjects and views. The result is a proposed change. With only codemode, return it to the caller. With repository access, check for existing ids, key folders and backing names before merging the three declaration maps into home.json and writing files relative to the repo. Sync adds keys and never retracts them. Review executable sources and backing boundaries before loading. Never expose a whole private directory to get one file.

For an existing population, you can instead add just one key. Ask a similar key for source and markdown. Write keys/<key>/source.* and meaning.md, declare the type and backing, then list the key on the population.

Run bin/arc sync, then start a fresh conversation holding only the subject. Ask the original question without naming any keys. Check the answer against the original evidence. Change a fact in a disposable backing and ask again. If the answer stays stale, find where you copied a fact into prose. If the agent guessed, fix the meaning or expose the missing evidence.

Try arcObject for a working case. Ask why a removed population member can still list a key, and which part of an ask decides whether that key runs.

From the repo root, run a fresh model session with the configured Pi account:

    ARC_QUESTION='A file disappears from a folder population and we sync again. Can its former arc still run a listed code key? What if I supply a replacement source for an unlisted key? Cite functions and the refusal status.' node src/smoke-arc.ts arcObject

To author instead, use arcAuthor as the held id and include the facts, intended question and a request for the exact draft JSON in ARC_QUESTION. Inspect the returned answer before applying it.

For a trial before merging, save the reviewed arguments to draftUniverse as JSON. Set ARC_DRAFT to that path and ARC_BACKINGS to a JSON map of external backing declarations when running src/smoke-arc.ts. Use absolute paths or ~/ for external data. The home is temporary. Python still runs with your permissions. See trials/energy/README.md for a replay.
