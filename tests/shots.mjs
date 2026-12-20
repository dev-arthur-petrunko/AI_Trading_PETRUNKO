// shots.mjs — README screenshots: EN first, then UK.
// Waits for hydration (intro), freezes CSS animations → deterministic, clean frames.
// Run: AI_PROJ=<repo> node tests/shots.mjs   (site must be up on localhost:3000)
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const D = process.env.AI_PROJ || process.cwd();
const URL = process.env.SITE || "http://localhost:3000";
const OUT = path.join(D, "tests", "shots");
fs.mkdirSync(OUT, { recursive: true });

const FREEZE = () => {
  document.querySelectorAll("*").forEach((el) => {
    const cs = getComputedStyle(el);
    if (cs.animationName && cs.animationName !== "none") el.style.animationPlayState = "paused";
  });
};

const browser = await chromium.launch();
const report = [];

async function open(lang, vp) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
  await ctx.addInitScript((l) => {
    try { window.localStorage.setItem("pt.lang", l); } catch {}
  }, lang);
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector(".intro.done", { timeout: 30000 });
  await page.waitForSelector(".panel", { timeout: 30000 });
  await page.waitForTimeout(3500); // charts/sphere settle
  return { ctx, page };
}

async function shot(page, name) {
  await page.evaluate(FREEZE);
  await page.waitForTimeout(600);
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: false });
  report.push(`${name} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
}

async function toTab(page, idx) {
  await page.locator(".nav-item").nth(idx).click();
  await page.waitForTimeout(2500);
}

// ---- EN (first) ----------------------------------------------------------
{
  const { ctx, page } = await open("en", { width: 1920, height: 1080 });
  await shot(page, "en-dashboard-1920.png");
  await toTab(page, 1); await shot(page, "en-markets-1920.png");
  await toTab(page, 2); await shot(page, "en-forecast-1920.png");
  await ctx.close();
}
// ---- UK (second) ---------------------------------------------------------
{
  const { ctx, page } = await open("uk", { width: 1920, height: 1080 });
  await shot(page, "uk-dashboard-1920.png");
  await toTab(page, 1); await shot(page, "uk-markets-1920.png");
  await ctx.close();
}
{ // phone portrait (default language = uk)
  const { ctx, page } = await open("uk", { width: 390, height: 844 });
  await shot(page, "uk-dashboard-390.png");
  await ctx.close();
}

await browser.close();
console.log(`SHOTS_OK ${report.length}`);
for (const r of report) console.log("  " + r);
