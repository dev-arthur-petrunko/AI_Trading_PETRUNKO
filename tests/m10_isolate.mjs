// m10_isolate.mjs — which CSS kill removes the ghost tiles: animation / filter / backdrop-filter?
import path from "node:path";
import { chromium } from "playwright";

const URL = process.env.SITE || "http://localhost:3000";
const OUT = path.join(process.cwd(), "tests", "shots");
const browser = await chromium.launch();

const VARIANTS = {
  "i-anim": `*{animation:none!important;transition:none!important}`,
  "i-filter": `*{filter:none!important;mix-blend-mode:normal!important}`,
  "i-backdrop": `*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}`,
  "i-pause": `*{animation-play-state:paused!important}`,
};

for (const [name, css] of Object.entries(VARIANTS)) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((l) => { try { localStorage.setItem("pt.lang", l); } catch {} }, "en");
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector(".intro.done", { timeout: 30000 });
  await page.waitForSelector(".panel", { timeout: 30000 });
  await page.waitForTimeout(3500);
  await page.addStyleTag({ content: css });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT, `${name}.png`), animations: "disabled", caret: "hide" });
  await ctx.close();
  console.log("shot:", name);
}

await browser.close();
console.log("ISO_DONE");
