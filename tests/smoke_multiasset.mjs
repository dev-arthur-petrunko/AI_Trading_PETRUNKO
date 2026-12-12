// Smoke: multi-asset UI (spec §C) — categories render, NVDA switch shows session/VIX,
// search palette opens, no pageerrors. Screenshots → tests/screens/.
import { chromium } from "playwright";
const URL = process.env.SITE || "http://localhost:3000";
const OUT = "tests/screens";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
const issues = [];
try {
  await page.goto(URL, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => document.documentElement.dataset.mode && document.querySelector(".sphere-mount canvas"), null, { timeout: 30000 });
  await page.waitForFunction(() => document.querySelector(".intro.done"), null, { timeout: 15000 });
  await page.waitForTimeout(2500);

  // 1. category tabs present
  const tabs = await page.locator(".cats .cat-tab").count();
  if (tabs < 6) issues.push(`category tabs: ${tabs}`);

  // 2. switch to STOCKS (text is language-dependent — match any locale)
  await page.locator(".cat-tab").filter({ hasText: /STOCKS|АКЦІЇ|АКЦИИ/ }).first().click();
  await page.waitForTimeout(1200);
  const pillText = await page.locator(".pill").allInnerTexts();
  if (!pillText.some((t) => t.includes("NVDA"))) issues.push(`NVDA pill missing: ${pillText.join(",")}`);
  await page.screenshot({ path: `${OUT}/smoke-stocks.png` });

  // 3. select NVDA → session badge + VIX gauge
  await page.locator(".pill", { hasText: "NVDA" }).first().click();
  await page.waitForTimeout(3500);
  const badge = await page.locator(".hstrip").innerText();
  if (!/OPEN|CLOSED|24\/7/.test(badge)) issues.push(`session badge missing: ${badge.slice(0, 120)}`);
  const body = await page.locator("body").innerText();
  if (!/VIX/.test(body)) issues.push("VIX label missing in NVDA mode");
  await page.screenshot({ path: `${OUT}/smoke-nvda.png` });

  // 4. ⌘K palette
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(600);
  const palette = await page.locator(".srch-ov").count();
  if (!palette) issues.push("command palette did not open");
  else {
    await page.keyboard.type("xau");
    await page.waitForTimeout(500);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(2500);
    const sym = await page.locator(".hstrip .sym").innerText();
    if (!sym.includes("XAU")) issues.push(`palette select failed: ${sym}`);
    if (!/OPEN|CLOSED|24\/7/.test(await page.locator(".hstrip").innerText())) issues.push("no session badge after XAU");
    await page.screenshot({ path: `${OUT}/smoke-xau.png` });
  }
} catch (e) {
  issues.push("EXC " + String(e).slice(0, 200));
}
if (errors.length) issues.push("pageerror: " + errors[0]);
console.log(issues.length ? "FAIL — " + issues.join(" ; ") : "SMOKE_OK");
await browser.close();
process.exit(issues.length ? 1 : 0);
