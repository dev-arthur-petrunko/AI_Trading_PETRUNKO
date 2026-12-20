// m9_scroll.mjs — Ghost hypothesis: sticky/fixed animated layers smeared during scroll-restore.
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

// report positioned layers + who has animations
const info = await page.evaluate(() => {
  const out = { sticky: [], fixed: [], animating: [], filters: [] };
  document.querySelectorAll("*").forEach((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.top > innerHeight + 200 || r.bottom < -200) return;
    const tag = `${el.tagName}.${el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className}`.slice(0, 60);
    if (cs.position === "fixed") out.fixed.push(tag);
    if (cs.position === "sticky") out.sticky.push(`${tag} @${Math.round(r.top)}`);
    if (cs.animationName && cs.animationName !== "none") out.animating.push(`${tag}:${cs.animationName}`);
    if ((cs.filter && cs.filter !== "none") || (cs.mixBlendMode && cs.mixBlendMode !== "normal")) out.filters.push(`${tag}:${cs.filter}/${cs.mixBlendMode}`);
  });
  return out;
});
console.log("FIXED:", JSON.stringify(info.fixed));
console.log("STICKY:", JSON.stringify(info.sticky));
console.log("ANIM:", info.animating.length, JSON.stringify(info.animating.slice(0, 12)));
console.log("FILTERS:", info.filters.length, JSON.stringify(info.filters.slice(0, 12)));

// A: page as-is
await page.screenshot({ path: path.join(OUT, "m9-a-as-is.png"), animations: "disabled" });

// B: hide ALL animation/filter/backdrop layers → static shell
await page.addStyleTag({ content: `*{animation:none!important;transition:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;filter:none!important;mix-blend-mode:normal!important}` });
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(OUT, "m9-b-bare.png"), animations: "disabled" });

// C: same as B but scrolled away & back (tests scroll-restore smearing)
await page.evaluate(() => window.scrollTo(0, 4000));
await page.waitForTimeout(700);
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(700);
await page.screenshot({ path: path.join(OUT, "m9-c-restored.png"), animations: "disabled" });

await ctx.close();
await browser.close();
console.log("M9_DONE");
