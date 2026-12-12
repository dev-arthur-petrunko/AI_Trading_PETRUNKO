// server/accum.mjs — hourly data accumulator for the AI (spec: “analyze every hour, collect
// everything into the database; when a day accumulates — assess a month, and so on”).
//
// Aggregation levels:
//   hourly  → ai_snapshots     (raw snapshots: forecast+metrics+backtest at the end of the hour, 24/day)
//   daily   → ai_rollup_daily  (daily rollups: averages for the day, 1/day)
//   monthly → ai_rollup_monthly(monthly rollups: from the daily ones, 1/month)
// Detailed file and field map: docs/AI_DATA.md.
import { analysis, forecastBrief, backtestBrief } from "./analysis.mjs";
import { selectSeries, db, meta } from "./store.mjs";
import { IDS, state } from "./exchange.mjs";
import { rsi, realizedVol } from "../lib/analyze.mjs";

const HOUR = 3_600_000;

// ---------------------------------------------------------------- schema (idempotent)
db.exec(`
CREATE TABLE IF NOT EXISTS ai_snapshots(
  symbol TEXT NOT NULL, ts INTEGER NOT NULL,
  price REAL, probUp REAL, probDown REAL, probFlat REAL, confidence REAL,
  rsi REAL, volAnn REAL, fng INTEGER,
  imbalance REAL, funding REAL, oiChange REAL,
  horizonDays INTEGER, analogs INTEGER, bestLabel TEXT, bestSim REAL,
  hitRate REAL, baseline REAL,
  PRIMARY KEY(symbol, ts)
);
CREATE INDEX IF NOT EXISTS ix_ai_snap_ts ON ai_snapshots(ts);

CREATE TABLE IF NOT EXISTS ai_rollup_daily(
  symbol TEXT NOT NULL, day TEXT NOT NULL,
  n INTEGER, probUpAvg REAL, probDownAvg REAL, confAvg REAL,
  priceClose REAL, rsiAvg REAL, fngAvg REAL, imbalanceAvg REAL, fundingAvg REAL,
  hitRate REAL, baseline REAL,
  PRIMARY KEY(symbol, day)
);

CREATE TABLE IF NOT EXISTS ai_rollup_monthly(
  symbol TEXT NOT NULL, month TEXT NOT NULL,
  n INTEGER, days INTEGER,
  probUpAvg REAL, probDownAvg REAL, confAvg REAL,
  priceClose REAL, hitRate REAL, baseline REAL,
  PRIMARY KEY(symbol, month)
);
`);

// ---------------------------------------------------------------- hourly snapshot

/** null for everything that is not a finite number: SQLite accepts only null. */
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Take an hourly snapshot for ONE coin (upsert on the hour boundary, UTC). */
export function snapshotOne(sym) {
  const f = analysis.forecasts[sym];
  if (!f) return false;
  const ts = Math.floor(Date.now() / HOUR) * HOUR;
  const st = state.stats[sym] || {};
  const sel = selectSeries(sym);
  const closes = sel ? sel.candles.map((c) => c.c) : [];
  const bt = backtestBrief(sym);
  const micro = analysis.micro[sym] || {};
  const depth = analysis.depth[sym];
  const best = f.best;

  db.prepare(`
    INSERT INTO ai_snapshots(symbol, ts, price, probUp, probDown, probFlat, confidence,
      rsi, volAnn, fng, imbalance, funding, oiChange,
      horizonDays, analogs, bestLabel, bestSim, hitRate, baseline)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(symbol, ts) DO UPDATE SET
      price=excluded.price, probUp=excluded.probUp, probDown=excluded.probDown,
      probFlat=excluded.probFlat, confidence=excluded.confidence,
      rsi=excluded.rsi, volAnn=excluded.volAnn, fng=excluded.fng,
      imbalance=excluded.imbalance, funding=excluded.funding, oiChange=excluded.oiChange,
      horizonDays=excluded.horizonDays, analogs=excluded.analogs,
      bestLabel=excluded.bestLabel, bestSim=excluded.bestSim,
      hitRate=excluded.hitRate, baseline=excluded.baseline
  `).run(
    sym, ts,
    num(st.price), num(f.probUp), num(f.probDown), num(f.probFlat), num(f.confidence),
    num(closes.length > 15 ? rsi(closes) : null),
    num(closes.length > 16 ? realizedVol(closes, 168, 24) : null),
    num(aux.fng),
    num(depth ? depth.imbalance : null),
    num(micro.funding), num(micro.oiChange),
    num(f.horizonDays), num(f.count),
    best && best.label != null ? String(best.label) : null, num(best ? best.sim : null),
    num(bt && bt.computed ? bt.hitRate : null), num(bt && bt.computed ? bt.baselineUp : null),
  );
  return true;
}

/** Take snapshots for target coins (spec §C5: favourites get the hourly pass). */
export function snapshotAll() {
  let n = 0;
  for (const sym of snapshotTargets()) if (snapshotOne(sym)) n++;
  meta.set("ai_last_snapshot", String(Date.now()));
  return n;
}

/** External reference data (FNG) — handed over by index.mjs so we don't spin the loop. */
export const aux = { fng: null };
export function setAux(patch) {
  if (patch && "fng" in patch) aux.fng = patch.fng;
}

// ---------------------------------------------------------------- rollups

const dayOf = (ts) => `strftime('%Y-%m-%d', ${ts} / 1000, 'unixepoch')`;
const monthOf = (ts) => `strftime('%Y-%m', ${ts} / 1000, 'unixepoch')`;

/** Daily rollups from hourly ones. `days > 0` limits the window — the hourly timer only
 *  needs today + yesterday; the startup pass stays full so history is never left stale. */
export function rollupDaily(symbol, days = 0) {
  const win = days > 0 ? `AND ${dayOf("ts")} >= date('now', '-${days} day', 'utc')` : "";
  const sql = `
    INSERT INTO ai_rollup_daily(symbol, day, n, probUpAvg, probDownAvg, confAvg,
      priceClose, rsiAvg, fngAvg, imbalanceAvg, fundingAvg, hitRate, baseline)
    SELECT symbol, ${dayOf("ts")} AS day, COUNT(*),
      AVG(probUp), AVG(probDown), AVG(confidence),
      NULL, AVG(rsi), AVG(fng), AVG(imbalance), AVG(funding), AVG(hitRate), AVG(baseline)
    FROM ai_snapshots WHERE symbol = ? ${win}
    GROUP BY day
    ON CONFLICT(symbol, day) DO UPDATE SET
      n=excluded.n, probUpAvg=excluded.probUpAvg, probDownAvg=excluded.probDownAvg,
      confAvg=excluded.confAvg, rsiAvg=excluded.rsiAvg, fngAvg=excluded.fngAvg,
      imbalanceAvg=excluded.imbalanceAvg, fundingAvg=excluded.fundingAvg,
      hitRate=excluded.hitRate, baseline=excluded.baseline`;
  db.prepare(sql).run(symbol);
  // day close = the day's last hourly price
  const closes = db.prepare(`
    SELECT day, (SELECT price FROM ai_snapshots s
      WHERE s.symbol = a.symbol AND ${dayOf("s.ts")} = a.day
      ORDER BY ts DESC LIMIT 1) AS priceClose
    FROM (SELECT DISTINCT ${dayOf("ts")} AS day, symbol FROM ai_snapshots
          WHERE symbol = ? ${win}) a
  `).all(symbol);
  const upd = db.prepare(`UPDATE ai_rollup_daily SET priceClose = ? WHERE symbol = ? AND day = ?`);
  for (const r of closes) if (r.priceClose !== null && r.priceClose !== undefined) upd.run(r.priceClose, symbol, r.day);
}

/** Monthly rollups from daily ones. */
export function rollupMonthly(symbol) {
  const sql = `
    INSERT INTO ai_rollup_monthly(symbol, month, n, days, probUpAvg, probDownAvg, confAvg,
      priceClose, hitRate, baseline)
    SELECT symbol, substr(day, 1, 7) AS month, SUM(n), COUNT(*),
      AVG(probUpAvg), AVG(probDownAvg), AVG(confAvg),
      NULL, AVG(hitRate), AVG(baseline)
    FROM ai_rollup_daily WHERE symbol = ? GROUP BY month
    ON CONFLICT(symbol, month) DO UPDATE SET
      n=excluded.n, days=excluded.days, probUpAvg=excluded.probUpAvg,
      probDownAvg=excluded.probDownAvg, confAvg=excluded.confAvg,
      hitRate=excluded.hitRate, baseline=excluded.baseline`;
  db.prepare(sql).run(symbol);
  const closes = db.prepare(`
    SELECT month, (SELECT priceClose FROM ai_rollup_daily d
      WHERE d.symbol = a.symbol AND substr(d.day,1,7) = a.month
      ORDER BY day DESC LIMIT 1) AS priceClose
    FROM (SELECT DISTINCT substr(day,1,7) AS month, symbol FROM ai_rollup_daily
          WHERE symbol = ?) a
  `).all(symbol);
  const upd = db.prepare(`UPDATE ai_rollup_monthly SET priceClose = ? WHERE symbol = ? AND month = ?`);
  for (const r of closes) if (r.priceClose !== null && r.priceClose !== undefined) upd.run(r.priceClose, symbol, r.month);
}

export function rollupAll(days = 0) {
  for (const sym of IDS) {
    rollupDaily(sym, days);
    rollupMonthly(sym);
  }
}

// ---------------------------------------------------------------- API payloads

/** Accumulation state (for the AI window and progress). */
export function aiState() {
  const one = (sql, ...args) => {
    try { return db.prepare(sql).get(...args) || {}; } catch { return {}; }
  };
  const h = one(`SELECT COUNT(*) n, MIN(ts) first, MAX(ts) last FROM ai_snapshots`);
  const d = one(`SELECT COUNT(*) n, MIN(day) first, MAX(day) last FROM ai_rollup_daily`);
  const m = one(`SELECT COUNT(*) n, MIN(month) first, MAX(month) last FROM ai_rollup_monthly`);
  const perSymbol = {};
  for (const sym of IDS) {
    const r = one(`SELECT COUNT(*) n, MAX(ts) last FROM ai_snapshots WHERE symbol = ?`, sym);
    perSymbol[sym] = { n: Number(r.n || 0), last: r.last ? Number(r.last) : 0 };
  }
  // full days = days with ≥ 20 hourly snapshots accumulated
  const fullDays = one(`SELECT COUNT(*) n FROM (SELECT strftime('%Y-%m-%d', ts/1000, 'unixepoch') AS day, COUNT(*) c FROM ai_snapshots GROUP BY day HAVING c >= 20)`);
  return {
    hourly: { count: Number(h.n || 0), first: h.first ? Number(h.first) : 0, last: h.last ? Number(h.last) : 0 },
    daily: { count: Number(d.n || 0), first: d.first || null, last: d.last || null },
    monthly: { count: Number(m.n || 0), first: m.first || null, last: m.last || null },
    fullDays: Number(fullDays.n || 0),
    nextHourAt: (() => {
      const last = Number(h.last || 0);
      if (!last) return Date.now() + HOUR;
      return last + HOUR;
    })(),
    perSymbol,
    lastSnapshotAt: Number(meta.get("ai_last_snapshot") || 0),
  };
}

/** Series for the AI window: level = hourly | daily | monthly. */
export function aiSeries(symbol, level = "hourly", limit = 48) {
  const n = Math.max(1, Math.min(1000, Number(limit) || 48));
  if (level === "monthly") {
    return db.prepare(`SELECT * FROM ai_rollup_monthly WHERE symbol = ? ORDER BY month DESC LIMIT ?`).all(symbol, n).reverse();
  }
  if (level === "daily") {
    return db.prepare(`SELECT * FROM ai_rollup_daily WHERE symbol = ? ORDER BY day DESC LIMIT ?`).all(symbol, n).reverse();
  }
  return db.prepare(`SELECT * FROM ai_snapshots WHERE symbol = ? ORDER BY ts DESC LIMIT ?`).all(symbol, n).reverse();
}

// ---------------------------------------------------------------- timers

let timer = null;
let favorites = null; // spec §C5: hourly snapshots accumulate for FAVOURITE assets only

/** Hand over the favourites (client sends {"fav":[...]} — see /api/ai/fav in index.mjs).
 *  Empty list → back to the core crypto whitelist (the spec says "not for all at once"). */
export function setFavorites(list) {
  if (Array.isArray(list)) favorites = list.length ? new Set(list) : null;
}
const CORE8 = ["BTC", "ETH", "SOL", "BNB", "XRP", "DOGE", "ADA", "AVAX"];
function snapshotTargets() {
  const set = favorites ?? new Set(CORE8);
  return IDS.filter((id) => set.has(id));
}

/** One-off “catch-up” snapshot + rollup (called at startup and hourly). */
export function tickOnce(days = 0) {
  try {
    const n = snapshotAll();
    rollupAll(days);
    return n;
  } catch (e) {
    console.warn("[accum]", e.message);
    return 0;
  }
}

/** Start the hourly cycle (plus a quick first tick at startup if the hour has passed). */
export function startAccumulator(log = console.log) {
  if (timer) return;
  const first = tickOnce(); // full pass once, so old days are never left unrolled
  log(`[accum] hourly accumulator started, snapshots: ${first} coins`);
  timer = setInterval(() => {
    const n = tickOnce(2);
    if (n) log(`[accum] hourly snapshot: ${n} coins, rows in DB: ${aiState().hourly.count}`);
  }, HOUR);
  // don't let the timer block process exit
  if (typeof timer.unref === "function") timer.unref();
}

export function stopAccumulator() {
  if (timer) clearInterval(timer);
  timer = null;
}
