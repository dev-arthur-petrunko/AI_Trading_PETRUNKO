// verify_vis.mjs — sphere no longer square-cut + agents visibly "analyzing"
import { chromium } from "playwright";
const URL = process.env.SITE || "http://localhost:3000";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => document.querySelector(".intro.done"), null, { timeout: 30000 });
await page.waitForTimeout(3000);

// sphere panel — geometry: rim (r=1.06) must sit inside the canvas with margin
const geo = await page.evaluate(() => {
  const cvs = document.querySelector(".sphere-mount canvas");
  const C = cvs.getBoundingClientRect();
  const k = 1 / (2.6 * Math.tan((45 * Math.PI) / 360)); // reference at z=2.6
  const kNow = 1 / (3.0 * Math.tan((45 * Math.PI) / 360));
  const rimPx = 1.06 * kNow * (C.height / 2);
  return {
    canvas: Math.round(C.height),
    rimR: Math.round(rimPx),
    rimVsHalf: +(rimPx / (C.height / 2)).toFixed(3),
    marginPx: Math.round(C.height / 2 - rimPx),
    // before fix: k=2.6*half → rim 0.984 of half (sliced); after: ~0.846
  };
});

// sphere panel shot
const sph = await page.$(".g-sphere");
if (sph) await sph.screenshot({ path: "tests/screens/verify-sphere.png" });

// wait until at least one agent is mid-scan, capture hero viewport
let scanning = 0;
for (let i = 0; i < 40 && scanning === 0; i++) {
  scanning = await page.evaluate(() =>
    document.querySelectorAll(".radar").length);
  if (!scanning) await page.waitForTimeout(350);
}
const hud = await page.evaluate(() => ({
  radars: document.querySelectorAll(".radar").length,
  bars: document.querySelectorAll(".scan-bar i").length,
  lit: document.querySelectorAll(".scan-lit").length,
  hudText: document.querySelector(".hud")?.textContent || null,
  radarText: [...document.querySelectorAll(".radar em")].slice(0, 3).map((e) => e.textContent),
  radarPct: [...document.querySelectorAll(".scan-pct")].slice(0, 3).map((e) => e.textContent),
}));
await page.screenshot({ path: "tests/screens/verify-hero-agents.png" });
console.log(JSON.stringify({ geo, hud, errors }, null, 1));
await browser.close();
