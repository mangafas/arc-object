# Brief 1 · Subjects and one execution path

## Checks

The implementation checkpoint was `6cc38cf9ca40660cb9c03cc59a98b72835cbe2f7` on the shared branch. The checkout was clean. I tested a fresh filesystem copy without the working data or dependencies. The independent clean-clone verdict is still pending.

```sh
CHECK=$(mktemp -d)
rsync -a --exclude=.git --exclude=.flow-worktrees --exclude=/data --exclude=node_modules ./ "$CHECK/"
cd "$CHECK"
npm ci --offline --no-audit --no-fund
node_modules/.bin/tsc --noEmit
npm test
node --disable-warning=ExperimentalWarning --test test/configured-eval.test.ts test/evaluation.test.ts
```

1. **Pass.** TypeScript exited 0. The full suite reported `tests 84`, `pass 84`, `fail 0`, `skipped 0`. The focused command above covers checks 2–6 and reported `pass 22`, `fail 0`.
2. **Pass.** `ok … two drivers, one grant, separate saved grades and a bare model request`. The warehouse selection has one scheduled and one attempted in each group. Guide scores 2/2 and inline scores 1/2. Input equals each response's input plus both cache fields.
3. **Pass.** The same test checks that the bare opening contains only the user message, with no hold list, Arc tools, legend or action.
4. **Pass.** `ok … reject altered inputs before dispatch and replay simultaneous duplicates`. Concurrent and sequential returns are equal, with one faux request. The mixed test repeats this for each driver.
5. **Pass.** `ok … grant caps count all saved response input and report the last session overrun`. Five IDs yield cumulative input of 1000, 2000, 3000, 3000, 3000. The third records `maxInputTokens exceeded` and later slots stop with `maxInputTokens reached`. The CLI test also checks all three flags and session exhaustion.
6. **Pass.** `ok … a killed session stays interrupted until an explicit decision`. SIGKILL during the provider call leaves interrupted state on read and replay, zero calls on replay, then an abandoned event. `ok … a reservation from before state files needs explicit resume` covers the older directory reservation.
7. **Pass.** `grep -rniE "energy|jointshock|arc-projects" src/evaluation src/runs keys/evaluationRun` printed nothing, exit 1.
8. **Pass in the original checkout.** The final Boolean compares each complete score object with an offline rescore.

```sh
node --disable-warning=ExperimentalWarning --input-type=module <<'JS'
import {ask} from './src/core/ask.ts';
import {openEvaluator} from './src/evaluation/open.ts';
import {closeWorld} from './src/core/world.ts';
const world=openEvaluator("data/energy-evaluator");
for(const arc of ["energyTransfer","energyTransfer2","energyRisk"]){
 const read=(key,args)=>{const a=ask(world,arc,key,args);if(a.status!=="ok")throw Error(a.receipt.error);return a.value};
 if(arc==="energyRisk"){
 for(const {id} of read("evaluationRun",{view:"list"})){
 const saved=read("evaluationRun",{id}).score;
 const rescored=read("score",read("evaluationRun",{id,view:"submission"}));
 console.log(arc,id,saved.points+"/"+saved.possible,JSON.stringify(saved)===JSON.stringify(rescored));
 }
 }else for(const r of read("experiment",{view:"selection",by:["condition"],measures:["points","possible","input"]}).rows)
 console.log(arc,r.condition,r.points+"/"+r.possible,r.input);
}
closeWorld(world);
JS
```

```text
energyTransfer broad 24/24 138594
energyTransfer selective 24/24 75168
energyTransfer2 selective 24/24 63995
energyTransfer2 revised 24/24 77249
energyRisk energy-evidence-01 0/6 true
energyRisk energy-evidence-02 6/6 true
energyRisk energy-jointshock-h3 6/6 true
energyRisk energy-programmable-01 6/6 true
```

9. **Pass.** In the fresh copy, `ARC_PLAYWRIGHT=$HOME/code/arc-projects/desk-kit/node_modules/playwright/index.mjs node trials/browser/subjects.mjs` started `bin/arc ui 0` and printed `Warehouse access · 0 runs → stock · guide · repeat 1 · completed · Session limit 1 · 1183 input tokens · $0`.
10. **Pass.** `rg -l "energyCommand|runEnergy|src/runs/worker" src trials test` printed nothing, exit 1. Deleted files are listed below.

## Observed

The browser and CLI run an offline provider that answers JSON null. Its result is an abstention. The controller test supplies separate faux providers and runs exact schedule entries through codemode. The read-only key supplies schedule, run list, state, attempt, grade and trace views. The mixed test compares the ungraded view with the saved attempt file.

During development the browser initially timed out because the held arc shared the evaluation ID. Renaming the held arc to stockroom preserved isolation. A second browser assertion saw empty text because the check collapsed the restored Runs section. It now waits for the visible row. Local kill tests initially reported running after SIGKILL. A SQLite lease now distinguishes a stopped worker while the OS still reports its PID. The final commands above include the corrected cases.

## Inferred

One dispatcher can serve both subject kinds. The model driver needs a provider call with no Arc home. Running it as a representation would let a read dispatch work. The drivers are the only added fixed points. Existing keys and links carry the results.

## Unknown

No paid provider or live billing was tested. A killed request may have incurred a charge without a saved response. Capped usage fails closed when unknown. The dispatcher serializes work per evaluation and scans granted attempts for usage. Large-store throughput is unmeasured. The separate verifier still needs a clean clone at the hand-off commit.

## Changed

- `src/evaluation/` contains the attempt contract, Pi and model drivers, TypeScript dispatcher, durable state, caps, offline provider and workbench compatibility. The local workbench translates its reviewed plan into a model definition and retains its operation IDs, journal, pause, timeout, reconciliation and historical rescore. `src/runs/read.py` remains for read-only workbench clients.
- `src/cli.ts`, `src/harness/local.ts`, `src/ui/server.ts`, the run action and catalog in shared `src/ui/desk.js`, and `src/desk/evaluations.py` connect the surfaces. Legacy JSON commands are accepted for existing clients. `keys/evaluationRun/` uses separate grade records for saved scores. The original score key still grades submissions offline.
- `universes/evaluations/warehouse.json` exercises both drivers. `universes/evaluations/frozen/records.json` maps archived schedules and the standalone file. Frozen definition bytes are unchanged. Energy replay, audit and author scripts import the shared code.
- Updated `test/{configured-eval,evaluation,runs}.test.ts`, `trials/browser/subjects.mjs`, `docs/eval-desk/{attempt,configure}.md` and `trials/energy/README.md`.
- Deleted `src/runs/command.ts`, `src/runs/worker.py`, `src/runs/provider.py`, `trials/energy/command.ts`, `trials/energy/evaluator.ts`, `trials/energy/orchestrate.ts`, `trials/energy/run.ts`, `trials/energy/session.ts`, `trials/energy/trace.ts` and `trials/energy/transfer/run.ts`.
