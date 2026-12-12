/** Point this capture at the isolated probe home only. Read operations only. */
import {writeFileSync} from "node:fs";
import {join} from "node:path";
const {chromium} = await import(process.env.ARC_PLAYWRIGHT || "playwright");
const browser = await chromium.launch();
const output = (name,data) => writeFileSync(join(process.env.E,name+".json"),JSON.stringify(data,null,2));
try {
  for (const [width,height] of [[390,844],[1280,800]]) {
    const page = await browser.newPage({viewport:{width,height}});
    const logs = [], focus = [];
    page.on("response",async r=>{
      if (r.url().endsWith("/api/ask")) logs.push({query:r.request().postDataJSON(),...await r.json()});
    });
    const start = Date.now();
    await page.goto(process.argv[2],{waitUntil:"networkidle"});
    const elapsedMs = Date.now()-start;
    const capture = async name=>{
      await page.screenshot({path:join(process.env.E,width+name+".png")});
      return {text:await page.locator("body").innerText(), scrollWidth:await page.evaluate(()=>document.documentElement.scrollWidth)};
    };
    const landing = await capture("landing");
    for (let i=0;i<6;i++) {
      await page.keyboard.press("Tab");
      focus.push(await page.evaluate(()=>document.activeElement.getAttribute("aria-label")||document.activeElement.innerText.slice(0,40)));
    }
    await page.getByText("Compare conditions",{exact:true}).first().click();
    await page.getByRole("button",{name:"Recurring"}).click();
    await page.getByText(/Showing 5 of 24/).waitFor();
    const comparison = await capture("comparison");
    await page.getByText("1. Incorrect answer",{exact:true}).first().click();
    await page.getByText("What the model received").click();
    const detail = await capture("detail");
    await page.getByText("All keys",{exact:false}).first().click();
    const unknown = page.locator(".keyrow").filter({hasText:"Sundial investigation"});
    await unknown.waitFor();
    const visibleKeys = await page.locator(".keyrow:visible .k").allInnerTexts();
    const key = await unknown.locator(".k").innerText();
    await unknown.getByRole("button",{name:"ask",exact:true}).click();
    await page.waitForTimeout(400);
    const binding = {key,visibleKeys,clicked:logs.some(r=>r.query.key===key),typedId:false};
    output(width+"-ui",{landing,elapsedMs,focus,comparison,detail,binding,logs});
    if(width===1280) output("requests",{summary:logs.find(r=>r.query.args?.scope==="recurring").query,
      detail:logs.find(r=>r.query.key==="observation").query});
  }
} finally {await browser.close()}
