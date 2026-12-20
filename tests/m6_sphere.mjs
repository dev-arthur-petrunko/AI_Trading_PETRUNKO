// m6_sphere.mjs — kill the Three.js sphere (element + rAF) and take a clean shot.
import path from "node:path";
import { chromium } from "playwright";

const URL = process.env.SITE || "http://localhost:3000";
const OUT = path.join(process.cwd(), "tests", "shots");
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await ctx.addInitScript((l) => { try { localStorage.setItem("pt.lang", l); } catch {} }, "en");
const page = await ctx.newPage();
await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForSelector(".intro.done", { timeout: 30000 });
await page.waitForSelector(".panel", { timeout: 30000 });
await page.waitForTimeout(4000);

// remove every canvas (sphere WebGL + lightweight-charts) and stop rAF loops
const removed = await page.evaluate(() => {
  const n = document.querySelectorAll("canvas").length;
  document.querySelectorAll("canvas").forEach((c) => c.remove());
  window.requestAnimationFrame = () => 0;
  return n;
});
console.log("canvases removed:", removed);
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(OUT, "m6-nocanvas.png"), animations: "disabled", caret: "hide" });
await ctx.close();
await browser.close();
console.log("M6_DONE");
