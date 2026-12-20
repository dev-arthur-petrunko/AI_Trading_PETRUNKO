// cap_shots.mjs — find a screenshot method WITHOUT the "ghost tile" artifact.
import fs from "node:fs";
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

const cdp = await ctx.newCDPSession(page);

// 1) CDPRaw: Page.captureScreenshot (not compositor aware)
{
  const r = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: false, captureBeyondViewport: false });
  fs.writeFileSync(path.join(OUT, "cap-raw.png"), Buffer.from(r.data, "base64"));
}
// 2) CDPSurface: fromSurface true (default)
{
  const r = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true, captureBeyondViewport: false });
  fs.writeFileSync(path.join(OUT, "cap-surface.png"), Buffer.from(r.data, "base64"));
}
// 3) CDPRaw+delay: grab after a stable period, also disable animations via Emulation
{
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await page.waitForTimeout(2500);
  const r = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: false, captureBeyondViewport: false });
  fs.writeFileSync(path.join(OUT, "cap-raw-reduced.png"), Buffer.from(r.data, "base64"));
}
// 4) Playwright default after Emulation reduced-motion
{
  await page.screenshot({ path: path.join(OUT, "cap-pw-reduced.png"), animations: "disabled", caret: "hide" });
}
await ctx.close();
await browser.close();
console.log("CAP_DONE");
