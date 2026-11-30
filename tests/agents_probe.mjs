// agents_probe.mjs — are agents rendered/visible, where are they?
// Panel IDs = the NEW HERO (spec v3): sphere center, book/fng left, fan/timeline right,
// 6 metric cards far left, 5 satellites far right + Events section + full-width candles.
import { chromium } from "playwright";
const URL = process.env.SITE || "http://localhost:3000";
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
const logs = [];
page.on("pageerror", (e) => logs.push("PAGEERROR " + String(e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") logs.push("ERR " + m.text().slice(0, 300)); });
await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => document.documentElement.dataset.mode && document.querySelector(".sphere-mount canvas"), null, { timeout: 30000 });
await page.waitForFunction(() => document.querySelector(".intro.done"), null, { timeout: 15000 });
await page.waitForTimeout(4000);
const res = await page.evaluate(() => {
  const ov = document.querySelector(".agents-overlay");
  const agents = [...document.querySelectorAll("[data-agent]")];
  // everything the app renders now (HERO + Events + Market)
  const panelIds = [
    "g-sphere", "g-book", "g-fng", "g-fan", "g-timeline",
    "mc-prob", "mc-conf", "mc-rsi", "mc-macd", "mc-vol", "mc-funding",
    "sat-fan", "sat-risk", "sat-top3", "sat-hit", "sat-feed",
    "g-feed", "g-tape", "g-candles",
  ];
  const found = panelIds.filter((id) => document.querySelector("." + id) || document.getElementById(id));
  // every id the roaming code (PANEL_IDS in Agents.tsx) needs measured to flip `ready`
  const roamIds = ["g-sphere", "g-book", "g-fng", "g-fan", "g-timeline",
    "sat-fan", "sat-risk", "sat-top3", "sat-hit", "sat-feed"];
  const roamMissing = roamIds.filter((id) => !document.querySelector("." + id));
  return {
    overlay: !!ov,
    overlayChildren: ov ? ov.children.length : -1,
    agents: agents.length,
    readyReady: roamIds.filter((id) => document.querySelector("." + id)).length >= 5,
    roamMissing,
    agentBoxes: agents.slice(0, 4).map((a) => {
      const r = a.getBoundingClientRect();
      return `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`;
    }),
    foundPanels: found,
    missingPanels: panelIds.filter((id) => !found.includes(id)),
    satsHaveIdClass: ["sat-fan","sat-risk","sat-top3","sat-hit","sat-feed"].map((id) => `${id}: el=${!!document.getElementById(id)} cls=${!!document.querySelector("." + id)}`),
  };
});
console.log(JSON.stringify(res, null, 1));
console.log("logs:", logs.length ? logs : "clean");
await browser.close();
