// m8_twoshots.mjs — decisive: two static shots 400ms apart + pixel diff.
// Ghosts identical in both frames => painted by the renderer (real).
// Ghosts differ between frames => capture/compositor artifact.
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

// freeze everything, kill smooth scrolling
await page.addStyleTag({ content: `*{animation:none!important;transition:none!important;} html{scroll-behavior:auto!important}` });
await page.waitForTimeout(2000);

const meta = await page.evaluate(() => ({ scrollY: window.scrollY, dpr: window.devicePixelRatio, vw: innerWidth, vh: innerHeight }));
console.log("meta:", JSON.stringify(meta));

const a = await page.screenshot({ path: path.join(OUT, "m8-1.png") });
await page.waitForTimeout(400);
const b = await page.screenshot({ path: path.join(OUT, "m8-2.png") });
const after = await page.evaluate(() => ({ scrollY: window.scrollY }));
console.log("scroll after:", JSON.stringify(after), "bytes:", a.length, b.length);

// raw PNG decode via playwright? simplest: diff through CDP screenshot again
// decode with zlib manually is overkill — use Node's built-in: compare bytes
let diff = 0;
const n = Math.min(a.length, b.length);
for (let i = 0; i < n; i++) if (a[i] !== b[i]) diff++;
console.log("byte diff:", diff, "/", n, (100 * diff / n).toFixed(2) + "%");

await ctx.close();
await browser.close();
console.log("M8_DONE");
