// m7_allcanvas.mjs — remove ALL canvases, stop everything, capture.
import path from "node:path";
import { chromium } from "playwright";
const URL = process.env.SITE || "http://localhost:3000";
const OUT = path.join(process.cwd(), "tests", "shots");
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await ctx.addInitScript((l) => { try { localStorage.setItem("pt.lang", l); } catch {} }, "en");
const page = await ctx.newPage();
await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForSelector(".intro.done", { timeout: 30000 });
await page.waitForSelector(".panel", { timeout: 30000 });
await page.waitForTimeout(4000);
const removed = await page.evaluate(() => {
  window.requestAnimationFrame = () => 0;
  const all = document.querySelectorAll("canvas");
  all.forEach((c) => c.remove());
  return all.length;
});
console.log("removed:", removed);
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(OUT, "m7-allcanvas.png"), animations: "disabled", caret: "hide" });
await ctx.close();
await browser.close();
console.log("M7_DONE");
