// History backfill: exchanges first (cycle REST, rate-limited), CoinGecko as deep fallback,
// Yahoo Finance adjusted close for tradfi assets (spec §C2).
import { SYMBOLS, klines, CG_IDS } from "./exchange.mjs";
import {
  insertCandles, candleBounds, meta, insertCgDaily, readCgDaily, readCandles, deepDaily,
  insertYahooDaily, readYahooDaily,
} from "./store.mjs";

export { deepDaily };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Crawl exchange klines backward until exchange listing, `target` bars or `maxBatches`.
 * Returns total bars now stored for (symbol, tf).
 */
async function backfill(symbolId, tf, target, maxBatches) {
  let { lo, n } = candleBounds(symbolId, tf);
  if (n >= target) return n;
  let end = lo > 0 ? lo - 1 : undefined;
  let bars = n;
  let batches = 0;
  let prevOldest = Infinity;
  while (bars < target && batches < maxBatches) {
    let rows = [];
    try {
      const res = await klines(symbolId, tf, undefined, end);
      rows = res.rows;
    } catch (e) {
      console.warn(`[history] ${symbolId} ${tf}: ${e.message}`);
      break;
    }
    if (!rows.length) break;
    insertCandles(symbolId, tf, rows);
    bars += rows.length;
    batches++;
    const oldest = rows[0].t;
    if (oldest >= prevOldest) break; // no progress → reached listing
    prevOldest = oldest;
    end = oldest - 1;
    await sleep(300); // respect rate limits
  }
  return bars;
}

/** Deep daily history from CoinGecko (free, no key) when exchange history is short. */
async function backfillCoingecko(symbolId, cgId) {
  if (readCgDaily(symbolId).length > 400) return;
  try {
    const url = `https://api.coingecko.com/api/v3/coins/${cgId}/ohlc?vs_currency=usd&days=max`;
    const ac = new AbortController();
    const tm = setTimeout(() => ac.abort(), 15000);
    let r;
    try {
      r = await fetch(url, { signal: ac.signal, headers: { "User-Agent": "ai-trading-petrunko/1.0" } });
    } finally {
      clearTimeout(tm);
    }
    if (!r.ok) throw new Error(`CG HTTP ${r.status}`);
    const j = await r.json();
    const rows = j.map((k) => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: 0 }));
    insertCgDaily(symbolId, rows);
    console.log(`[history] ${symbolId}: CoinGecko daily +${rows.length}`);
  } catch (e) {
    console.warn(`[history] ${symbolId} coingecko: ${e.message}`);
  }
}

/**
 * Deep daily history for tradfi (stocks / metals / energy / ETF) from Yahoo Finance
 * (free, no key): adjusted close with splits & dividends baked in, 10–25 years —
 * exactly what the analog search needs (spec §C2). Once per day (meta stamp).
 */
export async function backfillYahoo(s, log = console.log) {
  if (!s?.yh) return 0;
  const stamp = `yahoo_${s.id}`;
  const last = Number(meta.get(stamp) || 0);
  // the stamp is only written after a SUCCESSFUL pull — fresh stamp ⇒ skip without
  // touching the table (this check runs every minute per tradfi asset in topUpLoop)
  if (last && Date.now() - last < 24 * 3600_000) return 0;
  if (!last && readYahooDaily(s.id).length > 100) {
    // data is already in the DB (e.g. meta was reset) — adopt it instead of refetching
    meta.set(stamp, String(Date.now()));
    return 0;
  }
  try {
    // period1 = 1990, period2 = now — Yahoo delivers full daily span in one call
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s.yh)}` +
      `?period1=631152000&period2=${Math.floor(Date.now() / 1000)}&interval=1d&events=split`;
    const ac = new AbortController();
    const tm = setTimeout(() => ac.abort(), 20000);
    let r;
    try {
      r = await fetch(url, { signal: ac.signal, headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" } });
    } finally {
      clearTimeout(tm);
    }
    if (!r.ok) throw new Error(`Yahoo HTTP ${r.status}`);
    const j = await r.json();
    const res = j?.chart?.result?.[0];
    if (!res) throw new Error(j?.chart?.error?.description || "empty chart");
    const ts = res.timestamp || [];
    const q = res.indicators?.quote?.[0] || {};
    const adj = res.indicators?.adjclose?.[0]?.adjclose || q.close; // adjusted close (splits!)
    const rows = [];
    for (let i = 0; i < ts.length; i++) {
      const c = Number(adj?.[i] ?? q.close?.[i]);
      if (!Number.isFinite(c) || c <= 0) continue;
      rows.push({
        t: ts[i] * 1000,
        o: Number(q.open?.[i] ?? c),
        h: Number(q.high?.[i] ?? c),
        l: Number(q.low?.[i] ?? c),
        c,
        v: Number(q.volume?.[i] ?? 0),
      });
    }
    const n = insertYahooDaily(s.id, rows);
    meta.set(stamp, String(Date.now()));
    if (n) log(`[history] ${s.id}: Yahoo daily +${n} (${new Date(ts[0] * 1000).toISOString().slice(0, 10)} → adjusted close)`);
    return n;
  } catch (e) {
    log(`[history] ${s.id} yahoo: ${e.message}`);
    return 0;
  }
}

/**
 * Quick pass at boot: enough history for the dashboard and a first analysis
 * (~4000 hourly bars ≈ 166 days), 5m/1m for the chart, 1d for the 1d tab;
 * tradfi assets load their Yahoo daily history (adjusted close) first.
 */
export async function ensureHistory(log = console.log) {
  const started = Date.now();
  const report = {};
  for (const s of SYMBOLS) {
    if (!s.crypto) {
      // spec §C2: deep adjusted-close history first — the analysis series is Yahoo daily
      await backfillYahoo(s, log);
      const d1 = await backfill(s.id, "1d", 3000, 6);
      const h1 = await backfill(s.id, "1h", 2000, 4);
      report[s.id] = { h1, m5: 0, m1: 0, d1, yahoo: readYahooDaily(s.id).length };
      log(`[history] ${s.id}: yahoo ${report[s.id].yahoo} · 1h ${h1} · 1d ${d1}`);
      await sleep(300);
      continue;
    }
    const h1 = await backfill(s.id, "1h", 4000, 8);
    const m5 = await backfill(s.id, "5m", 1000, 1);
    const m1 = await backfill(s.id, "1m", 600, 1);
    const d1 = await backfill(s.id, "1d", 3000, 4);
    report[s.id] = { h1, m5, m1, d1 };
    log(`[history] ${s.id}: 1h ${h1} · 5m ${m5} · 1m ${m1} · 1d ${d1}`);
  }
  for (const s of SYMBOLS) {
    if (s.crypto && (report[s.id]?.h1 ?? 0) < 8760) await backfillCoingecko(s.id, s.cg);
    if (s.crypto) await sleep(1300); // CoinGecko free tier is strict
  }
  meta.set("historyInit", String(Date.now()));
  log(`[history] quick pass done in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  return report;
}

/**
 * Long background crawl toward the exchange listing (up to ~100k hourly bars),
 * one small batch at a time; `onBatch` lets the caller re-run analysis as the
 * history deepens. Never blocks the boot. Crypto only — tradfi history comes
 * from Yahoo daily (already complete at boot).
 */
export async function deepHistoryLoop(log = console.log, onBatch = () => {}) {
  const TARGET = 90000;
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const s of SYMBOLS) {
      if (!s.crypto) continue;
      const { n } = candleBounds(s.id, "1h");
      if (n >= TARGET) continue;
      const before = n;
      const after = await backfill(s.id, "1h", Math.min(TARGET, n + 3000), 3);
      if (after > before) {
        progressed = true;
        log(`[history] ${s.id} 1h deep: ${before} → ${after}`);
        onBatch(s.id, after);
      }
      await sleep(400);
    }
    await sleep(5000);
  }
  log("[history] deep crawl complete (hit the exchange listing)");
}

/** Incremental top-up of the newest candles for a timeframe. */
export async function topUp(symbolId, tf = "1h") {
  try {
    const { hi } = candleBounds(symbolId, tf);
    const res = await klines(symbolId, tf, hi > 0 ? hi : undefined, undefined);
    if (res.rows.length) insertCandles(symbolId, tf, res.rows);
    return res.rows.length;
  } catch (e) {
    console.warn(`[history] ${symbolId} ${tf} topUp: ${e.message}`);
    return 0;
  }
}

export { readCandles };
