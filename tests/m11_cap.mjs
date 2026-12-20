// m11_cap.mjs — decisive: find a screenshot path WITHOUT the ghost-tile artifact.
// Evidence so far: even a plain static HTML page (m1-static) tiles on full-viewport shots,
// while clip/element shots are clean => artifact is in the capture pipeline, not the app.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const URL = process.env.SITE || "http://localhost:3000";
const OUT = path.join(process.cwd(), "tests", "shots");
const W = 1920, H = 1080;

async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await ctx.addInitScript((l) => { try { localStorage.setItem("pt.lang", l); } catch {} }, "en");
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector(".intro.done", { timeout: 30000 });
  await page.waitForSelector(".panel", { timeout: 30000 });
  await page.waitForTimeout(3500);
  return { ctx, page };
}

const browser = await chromium.launch();

// 1) CDP fromSurface:true (compositor surface)
{
  const { ctx, page } = await newPage(browser);
  const cdp = await ctx.newCDPSession(page);
  try {
    const r = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true, captureBeyondViewport: false });
    fs.writeFileSync(path.join(OUT, "c1-surface.png"), Buffer.from(r.data, "base64"));
    console.log("c1-surface OK");
  } catch (e) { console.log("c1 fail:", e.message); }
  await ctx.close();
}

// 2) fullPage screenshot (tiles the whole document)
{
  const { ctx, page } = await newPage(browser);
  try {
    await page.screenshot({ path: path.join(OUT, "c2-fullpage.png"), fullPage: true, animations: "disabled", caret: "hide" });
    console.log("c2-fullpage OK");
  } catch (e) { console.log("c2 fail:", e.message); }
  await ctx.close();
}

// 3) clip = exact viewport (clip was clean at 800x500 in m2)
{
  const { ctx, page } = await newPage(browser);
  try {
    await page.screenshot({ path: path.join(OUT, "c3-clipvp.png"), clip: { x: 0, y: 0, width: W, height: H }, animations: "disabled", caret: "hide" });
    console.log("c3-clipvp OK");
  } catch (e) { console.log("c3 fail:", e.message); }
  await ctx.close();
}

await browser.close();

// 4) HEADED browser — real desktop compositor instead of headless surface
{
  const b2 = await chromium.launch({ headless: false, args: [`--window-size=${W},${H}`] });
  const { ctx, page } = await newPage(b2);
  try {
    await page.screenshot({ path: path.join(OUT, "c4-headed.png"), animations: "disabled", caret: "hide" });
    console.log("c4-headed OK");
  } catch (e) { console.log("c4 fail:", e.message); }
  await ctx.close();
  await b2.close();
}

// 5) headless + --disable-gpu (forces software raster path)
{
  const b3 = await chromium.launch({ args: ["--disable-gpu"] });
  const { ctx, page } = await newPage(b3);
  try {
    await page.screenshot({ path: path.join(OUT, "c5-nogpu.png"), animations: "disabled", caret: "hide" });
    console.log("c5-nogpu OK");
  } catch (e) { console.log("c5 fail:", e.message); }
  await ctx.close();
  await b3.close();
}

console.log("CAP11_DONE");
