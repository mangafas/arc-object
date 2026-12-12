/** Run from the frozen checkout with the dedicated probe home selected. */

import {pathToFileURL} from "node:url";
import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {spawnSync} from "node:child_process";

const load = path => import(path.startsWith(".") ? pathToFileURL(resolve(path)) : path);
const {BACKGROUND_CONTEXT: context} = await load("@earendil-works/chord/context");
const {fauxAssistantMessage, fauxToolCall} = await load("@earendil-works/pi-ai");
const {MemoryStorage} = await load("@earendil-works/pi-durable");
const {closeWorld,openWorld} = await load("./src/core/world.ts");
const {openArc} = await load("./src/harness/open.ts");
const {calls,fauxModels,textOf} = await load("./test/faux.ts");
const inputs = JSON.parse(readFileSync(process.argv[2], "utf8"));
const result = {};
function cli({arc,key,args={}}) {
  const r = spawnSync("bin/arc", ["ask",arc,key,JSON.stringify(args)], {encoding:"utf8"});
  if (r.status !== 0) throw Error(r.stderr);
  return {value: JSON.parse(r.stderr).type === "markdown" ? r.stdout : JSON.parse(r.stdout), receipt: JSON.parse(r.stderr)};
}
const query = {arc:"home",key:"find",args:{query:"sundial"}};
const key = cli(query).value.find(x=>x.match==="meaning").id;
const [arc] = cli({arc:"home",key:"find",args:{key}}).value;
inputs.unknown = {arc,key,args:{}};
const world = openWorld();
const {faux, models, agent, requests, reply} = fauxModels();
const opened = await openArc({world, storage:new MemoryStorage(), models, agent, hold:["home"]});
try {
  for (const [role, request] of Object.entries(inputs)) result[role] = {cli:cli(request)};
  const code = `
    const key = (await tools.arc_ask(${JSON.stringify(query)})).value.find(k=>k.match==="meaning").id;
    const [arc] = (await tools.arc_ask({arc:"home",key:"find",args:{key}})).value;
    const checks = ${JSON.stringify(inputs)};
    checks.unknown = {arc,key,args:{}};
    const records = {};
    for (const [role, item] of Object.entries(checks)) {
      records[role] = (await tools.arc_ask(item)).receipt;
    }
    return JSON.stringify(records);`;
  faux.setResponses([reply(calls(fauxToolCall("codemode",{code}))),reply(fauxAssistantMessage("done"))]);
  const submitted = await opened.root.submit({type:"input",content:"Inspect a saved attempt and discover the sundial representation."}, context);
  await submitted.wait(context);
  const tool = textOf(requests[1].find(m=>m.role==="toolResult"));
  const ids = JSON.parse(tool.split("Output:\n").at(-1));
  for (const [role,id] of Object.entries(ids)) result[role].arc = world.receipts.get(id);
  result.contextBytes = Buffer.byteLength(tool);
  result.session = world.links.out(ids.unknown,"during");
  result.askCount = world.links.in(result.session[0],"during").length;
  writeFileSync(process.argv[3],JSON.stringify(result,null,2));
} finally {
  await opened.close();
  closeWorld(world);
}
