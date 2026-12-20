// m12_static.mjs — is the ghosting reproducible on a PLAIN static page?
// If yes => pure screenshot-pipeline artifact, nothing to do with the app.
import path from "node:path";
import { chromium } from "playwright";

const OUT = path.join(process.cwd(), "tests", "shots");

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.setContent(`<body style="background:#0b0e14;color:#c9d1d9;font:16px monospace;margin:0;padding:8px">
${Array.from({ length: 60 }, (_, i) => `<p style="margin:4px 0">STATIC LINE ${i} — the quick brown fox jumps over the lazy dog 0123456789</p>`).join("")}
</body>`);
await page.waitForTimeout(800);

await page.screenshot({ path: path.join(OUT, "s1-full.png"), animations: "disabled" });
await page.screenshot({ path: path.join(OUT, "s2-clip.png"), clip: { x: 0, y: 0, width: 1920, height: 1080 }, animations: "disabled" });
const cdp = await ctx.newCDPSession(page);
try {
  const r = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true, captureBeyondViewport: false });
  const fs = await import("node:fs");
  fs.writeFileSync(path.join(OUT, "s3-surface.png"), Buffer.from(r.data, "base64"));
} catch (e) { console.log("surface fail:", e.message); }

await ctx.close();
await browser.close();
console.log("STATIC_DONE");
