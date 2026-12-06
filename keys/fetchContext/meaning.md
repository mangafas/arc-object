Sends a context fetcher after one question about this arc and returns its brief: a short Markdown answer with `path:line` citations, or "nothing found". Pass args `{"question": "..."}`. It runs in the background: asking returns a job id at once, collect the brief with `arc_wait`.

The fetcher is another agent, a pi run started read-only in the repository with its own window. It reads the arc's note, the docs, the code and the key sources under `~/code/arc-object/keys/`. It reads a lot so you don't have to; what comes back is only what it judged relevant.

Send several at once when the questions are independent, then wait on all of them.
