# 06 · Can a human reopen an agent’s finding?

**Decision.** Which parts of an investigation should transfer between the browser, command line and an Arc conversation? Start with a precise, reviewable reference to the selection. Preserve the desk’s existing choice to [keep private filters out of URLs](../../../src/ui/desk.js#L7).

[Braintrust](https://www.braintrust.dev/foundations/how-to-analyze-your-eval-results) offers natural language investigation in the product and queries from a coding agent. [Langfuse](https://langfuse.com/docs/evaluation/more/agentic-access) describes agents finding weak observations, adding examples to datasets and reviewing experiments through multiple clients. These are useful benchmarks for access. The harder question for us is whether a second reader can verify a specific statement without trusting the agent’s summary.

## A discrepancy reproduced before the shared selection change

Update. The grid now searches cell names as well as attempt IDs. The table records the earlier behaviour. Both queries below should now return adapt-1 in both clients.

The [observation key](../../../keys/observation/source.py) exposes the historical case name in replay.case. The [experiment key](../../../keys/experiment/source.py) searches that name as well as the attempt ID. The [browser filter](../../../src/ui/workspace.js#L54) searches the attempt ID but does not receive a cell name in the compact group records. I ran the actual filter function in Node against the schedule returned by the CLI, without a browser or model.

| Search term | CLI experiment rows | UI filter on the same schedule |
|---|---|---|
| adapt-1\|P\|H2\|1 | adapt-1 | No rows |
| spike-91-153a583cab563a3e | adapt-1 | adapt-1 |

Search retrieves the task. Selecting the exact attempt is a second step. This difference matters if someone pastes a case from a replay plan. It does not establish that users expect identical search syntax.

### Reproduce from the repository root

Requires the [local historical source](../operate.md). Uses a disposable home, records inspection receipts there and leaves the directory for inspection. This tests the filtering function only.

```sh
(
  set -eu
  export ARC_DATA_DIR="$(mktemp -d)"
  export ARC_SPIKE_ROOT="$HOME/code/arc-core/tools/arc-object"
  echo "$ARC_DATA_DIR"
  node --disable-warning=ExperimentalWarning trials/desk/home.ts > "$ARC_DATA_DIR/config"
  bin/arc sync "$ARC_DATA_DIR/config" >/dev/null
  node <<'JS'
const fs = require('node:fs')
const vm = require('node:vm')
const {execFileSync} = require('node:child_process')
const filter = vm.runInNewContext(fs.readFileSync('src/ui/workspace.js','utf8')+'\nscheduleRows')
for (const query of ['adapt-1|P|H2|1','spike-91-153a583cab563a3e']) {
  const args = {left:'P/H2',right:'C/H2',scope:'all',query}
  const d = JSON.parse(execFileSync('bin/arc',['ask','step4Spike','experiment',JSON.stringify(args)]))
  const tasks = rows => rows.map(r => r.task)
  console.log(query, tasks(d.rows), tasks(filter(d,[args.left,args.right],query)))
}
JS
)
```

## What to try

Ask an agent for the recurring misses comparing P/H2 with C/H2. In a fresh home I obtained five tasks, 0/15 and 15/15 with that pair and scope. The 344/360 headline covers all five conditions. A citation should carry the experiment arc, snapshot, ordered conditions, scope, task IDs and any cited attempt IDs. A specific observation should also state whether its trace was available. A fresh inspection has its own receipt.

Two options are to include cell names in every schedule or teach agents to supply the existing attempt ID. Prefer the latter first. It works beyond historical cells and keeps the schedule compact. It leaves legacy case searches unresolved. Check how often those names are copied before widening the search contract. A full selection can contain private text, so make sharing explicit and preview the fields.

## Independent follow-up assignment

> Review agent handoffs using docs/eval-desk/research/06-agent-access.md, docs/eval-desk/binding.md and test/composition.test.ts. Produce agent-handoff.md with a human-readable finding and a machine-readable selection for a synthetic two-condition run. Reopen it in HTTP, CLI and scripted codemode. Compare task IDs, recorded and scheduled counts, observation identity and source availability. Reverse the conditions, hide one repeat, change the snapshot and supply a cell name instead of an attempt ID. Record which cases fail today. Require explicit stale or missing evidence and zero execution commands on inspection. Keep private filters out of public URLs. Use offline fixtures only and leave product code unchanged.
