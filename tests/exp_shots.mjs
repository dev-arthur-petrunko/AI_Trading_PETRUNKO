// exp_shots.mjs — isolate the "ghost tiles" screenshot artifact.
// Variants A/B/C captured, then left as crops for inspection.
import path from "node:path";
import { chromium } from "playwright";

const URL = process.env.SITE || "http://localhost:3000";
const OUT = path.join(process.cwd(), "tests", "shots");

const browser = await chromium.launch();

async function makePage({ killBackdrop, killRaf }) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((l) => { try { localStorage.setItem("pt.lang", l); } catch {} }, "en");
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector(".intro.done", { timeout: 30000 });
  await page.waitForSelector(".panel", { timeout: 30000 });
  await page.waitForTimeout(3500);
  if (killBackdrop) {
    await page.addStyleTag({ content: `*{animation:none!important;transition:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}` });
    await page.waitForTimeout(1200);
  }
  if (killRaf) {
    await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
    await page.waitForTimeout(1200);
  }
  return { ctx, page };
}

// A: playwright animation freeze only
{
  const { ctx, page } = await makePage({});
  await page.screenshot({ path: path.join(OUT, "exp-a.png"), animations: "disabled", caret: "hide" });
  await ctx.close();
}
// B: + kill CSS animation/transition + backdrop-filter
{
  const { ctx, page } = await makePage({ killBackdrop: true });
  await page.screenshot({ path: path.join(OUT, "exp-b.png"), animations: "disabled", caret: "hide" });
  await ctx.close();
}
// C: + freeze rAF loops too
{
  const { ctx, page } = await makePage({ killBackdrop: true, killRaf: true });
  await page.screenshot({ path: path.join(OUT, "exp-c.png"), animations: "disabled", caret: "hide" });
  await ctx.close();
}

await browser.close();
console.log("EXP_DONE");
