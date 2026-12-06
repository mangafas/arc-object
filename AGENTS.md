# arc-object

The real build of the arc object. The model was settled in arc-core: the spike
is `~/code/arc-core/tools/arc-object/` (results in its `RESULTS.md`), and the
decisions taken after it are in
`~/code/arc-core/docs/context-dump/session_2026-11-28.md`. Read that once if
you're starting cold.

## The model

- **arc**: an id. An arc with nothing else is still an arc. Only the home
  creates ids.
- an arc **lists keys**. The list is the authority: a listed key with nothing
  behind it is empty, and data under an arc that doesn't list the key can't be
  reached.
- one verb: `ask(arc, key, args?)` gives you the **representation**.
- a **key** is an arc too. It declares a **type** and, if it reads data, a
  **backing**. Ask a key for `source` to get its code, or for `markdown` to get
  its meaning.
- a **type** is a language plus its one runner: markdown, sqlite, code, agent,
  graph. Runners are the only fixed points. A new key is a small file. A new
  type is a new runner, and that's rare.
- a **backing** is an arc too. It names where the data already lives, and for
  sqlite which column scopes each table to an arc. Keys reach into it; they
  never copy it.
- two built-in keys sit at the bottom: `source` (a key's code) and `find` (on
  the `home` arc). Neither one is an arc.
- every ask leaves a **receipt**. A receipt is an arc, linked `about` the arc
  that was asked. Ask it for `receipt`.
- a **variant** is the caller's own source run in place of a key's. It becomes
  an arc with a `variantOf` link to the key it proxies, and it inherits that
  key's type and backing.
- **relationships** are one type: graph. `(from, kind, to)` links, read from
  either end by a graph key.
- a **conversation is a session**: one arc, its id the conversation's Pi
  provider session id. Every ask in it leaves a receipt linked `during` it, so
  `asked` lists them. A fork is a new arc, linked `forkOf`.
- the **working set** is what a conversation holds, shown in H3 (each arc with
  its keys, plus one legend line per key). It renders by delta: the section
  stays as first sent, a later hold arrives in `arc_hold`'s result, and the
  section catches up after a compaction (Pi Durable's `shown` tells it).
- the model works in **codemode**: it's offered one tool and calls `arc_hold`,
  `arc_drop`, `arc_ask` and `arc_wait` from its script, so only what the script
  returns lands in the window. There is no find tool.

A sqlite key never sees more than its arc. The runner copies only the arc's
rows into a fresh in-memory db and runs the query there, so no query, variant
or not, can leave the arc. No `:arc` needed.

## Layout

```
src/core/     home, ask, runners, sources, receipts, links, find. no pi, no model
src/harness/  Pi Durable: working set, the arc extension, openArc (codemode on)
src/model.ts  Sol through the openai-codex subscription. don't touch the provider wiring
keys/         one folder per key: source.* and meaning.md
home.json     the declarations: backings and keys. authoring form, loaded by `arc sync`
data/         the home, links, receipts, variants (ignored)
bin/arc       CLI: sync, ask, get, ui (a local page over the home)
src/ui/       the page and its small server
```

Tests: `npm test` (faux provider, no network). One real run:
`node src/smoke-arc.ts <session-id> <session-id>`. Node ≥ 22.19; `.ts` runs
as is, nothing to build. The Pi packages are pinned at exactly 1.5.2; their
README and `dist/*.d.ts` are the source of truth for their API.

## Version control: never raw git

Everything goes through `scripts/flow`. Never run `git commit`, `merge`,
`branch` or `push`, and never ask the human about commits or branches.

```sh
FLOW_AGENT=<you> scripts/flow checkpoint -m "msg"
FLOW_AGENT=<you> scripts/flow land -m "one-line outcome"   # only when done and tested
scripts/flow status | sync | undo
```

`<you>` is `claude-code`, `codex`, `pi` or `opencode`. Multi-agent tasks:
`docs/FLOW-TASKS.md`.

## arc-core

`~/code/arc-core` holds the design history and the old implementation. Read it
by explicit path when you need it. Never port from it just because the code
exists there.
