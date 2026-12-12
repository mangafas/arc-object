# Shared Arc binding

## Discovery

Run from the checkout. To isolate a home, export `ARC_DATA_DIR="$(mktemp -d)"` before starting the CLI, UI and conversation. `ARC_KEYS_DIR` optionally selects a complete keys directory, including core keys. Explicit options to `openWorld` take precedence. Relative backing locations resolve against the world root. Python keys with a declared folder use that working directory. Python sources and variants are trusted local code with the caller's permissions.

```sh
bin/arc sync home.json
bin/arc ask home find '{"view":"overview"}'
bin/arc ui 4747
```

Use the printed loopback URL. In a fresh Arc conversation, start with `await tools.arc_ask({arc:"home",key:"find",args:{view:"overview"}})`. In the matrix, **find** means that call with the indicated JSON as args, or `bin/arc ask home find '<JSON>'`. **ask A K** means `await tools.arc_ask({arc:A,key:K,args})` or `bin/arc ask A K '<JSON>'`, substituting the discovered ids. The page generates both requests with actual arguments and isolates variants using `printf` and `--source -`. Copying may include private arguments. Shared navigation URLs contain only the arc id.

| Starting point and question | Input and sequence | Visible route | Result and evidence |
|---|---|---|---|
| Unknown home, what's here? | find `{"view":"overview"}` | Sidebar | Counts, keys with type, backing, legend, availability and listing counts, variants and originals, backing locations and scopes, conversations with ask counts, last 40 receipts |
| Which subjects? | find `{"view":"ids"}` or `{"key":"K","limit":20,"offset":0}` | Browse arcs or open a key and click its listing count, then Next | Sorted ids and links. Filter ids with query. Counts for sessions, notes, conversations and receipts count listings of events, note, asked and receipt respectively |
| Unknown key | find `{"query":"words"}`, then find by key | Search by id or meaning, open key, follow listed arcs | Id matches then scored meanings. Limit defaults to 20, offset to 0. Quick search requests 15 |
| What can I ask? | find `{"view":"arc","id":"A"}` or `bin/arc get A` for just id and ordered keys | Open any arc | Id, kind, listed keys, declarations, backing, sample of listing ids and total, links in both directions, receipt detail when listed and ask count |
| What does K mean? | ask K markdown, ask K source | Open key, ask markdown and source | Authored meaning and exact source. Only built-ins lack key arcs |
| Representation, query or variant | ask A K with JSON and optional source string, CLI also accepts `--source file` | Args / source, ask, follow result ids or variant | Value, status, receipt id, optional variant id. Ask the variant for source or variantOf |
| History and errors | find `{"about":"A"}`, ask the returned id for receipt, about or during when listed | Ask history, receipt link, conversation and its asked key | Newest first. Compare arc, key, input and source fingerprints, status and output. Only session asks carry during |
| Missing or denied | Inspect A then ask A K | Availability warning, ask or Check another key | Missing backing/source is visible in metadata. A listed empty representation retains empty. Unlisted, unknown-arc and error each have their own receipts |
| Agent | ask A K, then `await tools.arc_wait({jobs:[job]})` | Run agent, confirm | Arc returns a job then terminal answer with receipt id. CLI and UI wait for the same terminal result. Refresh does not start a job |
| Last operator sync | find `{"view":"sync"}` | Latest sync | Selection, timestamp, counts and status or failure. Empty until sync. The operator runs `bin/arc sync [file]` locally. No remote path selection or execution |

Overview and detail GETs project the same core metadata as find and emit no receipts. Every explicit ask, including search, emits one. Counts and history can change between asks. Receipt inputs are fingerprints and cannot reconstruct private arguments. Key meanings document argument names, units and defaults. There is no universal argument schema. Exact arc ids in structured results are linked without interpreting domain fields.

## Verification and limits

Run `node --disable-warning=ExperimentalWarning --test test/binding.test.ts` and `npm test`. A temporary home receives a randomly named SQL key and subject by sync after the UI server starts. The actual CLI process, UI HTTP requests and fresh Pi Durable codemode session with a faux provider each discover it by meaning. A disconnected client must fail the same discovery assertion. Tests compare terminal statuses, values, ordering, units, hashes, unique receipts, links, paging, invalid and unlisted requests, variants, a local echo agent and sync failure. The test also executes a copied shell command, checks rendered links, and launches a backed Python key outside the checkout. No remote model is called.

Browser interaction and visual checks belong to the integrated experience pass. The fixture checks the HTTP and rendering paths without automating a browser. The local UI requires its own origin and JSON for POST. Use only trusted declarations and sources.

## Local workbench

Opening a home with the desk declarations enables the same allowlisted
command in three clients. A normal ask never submits a job. The browser
copies the exact requests, including the stable operation id, below each
action. The commands change only the dedicated local home.

| Goal | CLI | Browser | Codemode |
|---|---|---|---|
| Preview or list work | `bin/arc ask workbench localRun` | New local run or Run history | `await tools.arc_ask({arc:"workbench",key:"localRun"})` |
| Submit, resume, cancel, reconcile or rescore | `bin/arc run '{"action":"start","id":"check","pauseAfterOne":true}'` | Confirm the preview or act on a saved run | `await tools.arc_run({input:{action:"start",id:"check",pauseAfterOne:true}})` |
| Recover status and plan by id | `bin/arc ask workbench localRun '{"id":"check"}'` | Run history | `await tools.arc_ask({arc:"workbench",key:"localRun",args:{id:"check"}})` |
| Compare results | `bin/arc ask trial.check experiment` | Experiments or a run's results | `await tools.arc_ask({arc:"trial.check",key:"experiment"})` |

Use the same id with action `resume` to finish the example. The operation
and its provider log are durable even when no client is connected. The
command also registers a trial arc. A crash between saving and registration
can leave only the workbench record. Repeating the original command repairs
the listing. An inspection receipt only identifies the read. The command
is intentionally separate from `ask` and automatic tool replay.

Run `node --test test/round2.test.ts` for both directions through the HTTP
surface, real CLI processes and fresh scripted codemode sessions. The test
compares terminal records and provider calls, including refused requests.
Python code keys receive the world's data directory and actual subject id.
They still run with local privileges. Only use trusted declarations and
variants. A dedicated home does not isolate untrusted code.
