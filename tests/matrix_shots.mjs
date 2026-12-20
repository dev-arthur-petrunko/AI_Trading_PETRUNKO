// matrix_shots.mjs — where does the ghosting come from?
// T1 static page (mechanism), T2 clip, T3 element, T4 virtual-time pause, T5 no WS.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const URL = process.env.SITE || "http://localhost:3000";
const OUT = path.join(process.cwd(), "tests", "shots");
const browser = await chromium.launch();

async function newPage({ ws = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((l) => { try { localStorage.setItem("pt.lang", l); } catch {} }, "en");
  if (!ws) {
    try { await ctx.routeWebSocket("**", (ws) => ws.close()); } catch (e) { console.log("routeWS unsupported:", e.message); }
  }
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector(".intro.done", { timeout: 30000 });
  await page.waitForSelector(".panel", { timeout: 30000 });
  await page.waitForTimeout(4000);
  return { ctx, page };
}

// T1 — static page: does the mechanism ghost at all?
{
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  await page.setContent(`<body style="background:#111;color:#eee;font:24px monospace">
    ${Array.from({ length: 30 }, (_, i) => `<p>STATIC LINE ${i} — quick brown fox jumps over the lazy dog</p>`).join("")}
  </body>`);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, "m1-static.png"), animations: "disabled" });
  await ctx.close();
}

// T2 clip of app
{
  const { ctx, page } = await newPage();
  await page.screenshot({ path: path.join(OUT, "m2-clip.png"), clip: { x: 0, y: 0, width: 800, height: 500 }, animations: "disabled" });
  // T3 element
  await page.locator(".panel").first().screenshot({ path: path.join(OUT, "m3-element.png"), animations: "disabled" });
  await ctx.close();
}

// T4 virtual time pause (freeze JS timers + compositor) then capture
{
  const { ctx, page } = await newPage();
  const cdp = await ctx.newCDPSession(page);
  try {
    await cdp.send("Emulation.setVirtualTimePolicy", { policy: "pause", maxVirtualTimeTaskStarvationCount: 10000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(OUT, "m4-vtime.png"), animations: "disabled" });
    await cdp.send("Emulation.setVirtualTimePolicy", { policy: "advance" }).catch(() => {});
  } catch (e) { console.log("T4 fail:", e.message); }
  await ctx.close();
}

// T5 websocket cut → numbers stop ticking → settle → shot
{
  const { ctx, page } = await newPage({ ws: false });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: path.join(OUT, "m5-nows.png"), animations: "disabled" });
  await ctx.close();
}

await browser.close();
console.log("MATRIX_DONE");
