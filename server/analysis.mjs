// Analysis orchestrator (main thread): owns results state and dispatches CPU-heavy
// jobs to a small worker_threads pool. Forecast cadence ≈ 60s per symbol per spec.
import { Worker } from "node:worker_threads";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SYMBOLS, IDS, fetchMicro } from "./exchange.mjs";
import { getAsset, caps } from "./universe.mjs";
import { buildSummaryText } from "../lib/analyze.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));

export const analysis = {
  forecasts: {}, // sym -> Forecast
  timelines: {}, // sym -> [{ t, sim, r7d, r30d, src }]
  backtests: {}, // sym -> BacktestResult
  meta: {}, // sym -> { tf, windowLen, bpd, bars }
  summaryText: {},
  micro: {}, // sym -> { funding, oiChange }
  microAt: {},
  depth: {}, // sym -> { imbalance, bids, asks, ts } (filled by feeds)
  dirty: new Set(),
  lastForecast: {},
  ready: false,
  backtestTries: {}, // sym -> attempts (a never-computed backtest must not block readiness forever)
  backtestGaveUp: {},
  log: () => {},
};

const FORECAST_TTL = 60_000;
// spec §C5: the selected asset every ~60 s, the rest of the universe round-robin
// every 15 minutes (so 31 symbols do not hog the 2 workers)
const FORECAST_IDLE_TTL = 15 * 60_000;
const MICRO_TTL = 300_000;
const BACKTEST_REFRESH = 20 * 60_000;
const BACKTEST_RETRY = 60_000;
const BACKTEST_MAX_TRIES = 3;
const WORKERS = 2;

/** Class-aware time settings for the analytic core (spec §C3). */
export function timeScaleOf(sym) {
  const a = getAsset(sym);
  if (!a) return {};
  const c = caps(a);
  return { daysPerYear: c.daysPerYear, tradingCalendar: c.tradingCalendar };
}

// ---------------------------------------------------------------- worker pool

const queue = [];
const pending = new Map(); // id -> {resolve, reject}
const workers = [];
const crashCount = {}; // worker index -> consecutive crashes (restart backoff)
let nextId = 1;

function spawnWorker(i) {
  const w = new Worker(path.join(here, "worker.mjs"), { name: `analysis-${i}` });
  w._busy = false;
  w._ids = new Set();
  w.on("message", (msg) => {
    crashCount[i] = 0;
    w._busy = false;
    w._ids.delete(msg.id);
    const p = pending.get(msg.id);
    pending.delete(msg.id);
    if (p) msg.ok ? p.resolve(msg) : p.reject(new Error(msg.error || "worker error"));
    pump();
  });
  const fail = (err) => {
    for (const id of w._ids) {
      const p = pending.get(id);
      pending.delete(id);
      p?.reject(err instanceof Error ? err : new Error(String(err)));
    }
    w._ids.clear();
    const idx = workers.indexOf(w);
    if (idx >= 0) workers.splice(idx, 1);
    const n = (crashCount[i] = (crashCount[i] || 0) + 1);
    if (n > 10) {
      analysis.log(`[analysis] worker ${i} crashed ${n}× in a row — giving up on restart`);
      return;
    }
    // fixed 1.5s restart turned a crashing worker into a hot loop
    const delay = Math.min(60_000, 1000 * 2 ** Math.min(n, 6));
    analysis.log(`[analysis] worker ${i} crashed (${err?.message || err}) — restart #${n} in ${delay / 1000}s`);
    setTimeout(() => spawnWorker(i), delay);
  };
  w.on("error", fail);
  w.on("exit", (code) => { if (code !== 0) fail(new Error(`exit ${code}`)); });
  workers.push(w);
  return w;
}

function pump() {
  for (const w of workers) {
    if (w._busy || !queue.length) continue;
    const job = queue.shift();
    w._busy = true;
    const id = nextId++;
    w._ids.add(id);
    pending.set(id, { resolve: job.resolve, reject: job.reject });
    w.postMessage({ ...job.msg, id });
  }
}

function dispatch(msg) {
  return new Promise((resolve, reject) => {
    queue.push({ msg, resolve, reject });
    pump();
  });
}

// ---------------------------------------------------------------- results state

export function forecastBrief(sym) {
  const f = analysis.forecasts[sym];
  if (!f) return null;
  return {
    probUp: f.probUp,
    probDown: f.probDown,
    probFlat: f.probFlat,
    confidence: f.confidence,
    clearEdge: f.clearEdge,
    edge: f.edge,
    horizonDays: f.horizonDays,
    count: f.summary.count,
    upCount: f.summary.upCount,
    best: f.best ? { label: f.best.label, t: f.best.t, sim: f.best.sim, r: horizBest(f) } : null,
    second: f.second ? { label: f.second.label, t: f.second.t, sim: f.second.sim } : null,
    components: f.components,
    medianMove: f.medianMove,
    spread: f.spread,
    bins: f.bins,
    implied: f.implied,
    analogs: f.analogs.slice(0, 50),
    computedAt: f.computedAt,
    enoughData: f.enoughData,
    timelineTop: (analysis.timelines[sym] || []).length,
    text: analysis.summaryText[sym] || "",
    meta: analysis.meta[sym] || null,
    cal: analysis.meta[sym]?.cal || "calendar", // "trading" horizons for tradfi (§C3)
    micro: analysis.micro[sym] || {},
  };
}

function horizBest(f) {
  return f.summary.nDays >= 30 ? f.best?.r30d : f.summary.nDays >= 7 ? f.best?.r7d : f.best?.r1d;
}

export function backtestBrief(sym) {
  const b = analysis.backtests[sym];
  if (!b) return { computed: false, note: "Computing…" };
  return {
    computed: b.computed,
    n: b.n,
    taken: b.taken,
    coverage: b.coverage,
    hitRateAll: b.hitRateAll,
    hitRateTaken: b.hitRateTaken,
    baselineUp: b.baselineUp,
    horizonDays: b.horizonDays,
    note: b.note,
    from: b.from,
    to: b.to,
    tf: b.tf || "1h",
    ms: b.ms,
    calibration: b.calibration,
    equity: b.equity,
  };
}

// ---------------------------------------------------------------- micro inputs

async function microFor(sym) {
  const at = analysis.microAt[sym] || 0;
  if (Date.now() - at > MICRO_TTL) {
    try {
      const m = await fetchMicro(sym);
      analysis.micro[sym] = { ...(analysis.micro[sym] || {}), ...m };
      analysis.microAt[sym] = Date.now();
    } catch (e) {
      analysis.log(`[analysis] ${sym} micro: ${e.message}`);
    }
  }
  const depth = analysis.depth[sym];
  return { ...(analysis.micro[sym] || {}), imbalance: depth?.imbalance ?? 0 };
}

function riskNote(micro) {
  if (micro?.funding !== undefined && Math.abs(micro.funding) > 0.0003) {
    return micro.funding > 0
      ? "high funding rate (skew to longs)"
      : "high negative funding rate (skew to shorts)";
  }
  return undefined;
}

// ---------------------------------------------------------------- jobs

const inflight = new Set();

export function requestForecast(sym, hooks = {}) {
  if (inflight.has(`f:${sym}`)) return;
  inflight.add(`f:${sym}`);
  microFor(sym)
    .then((micro) => dispatch({ job: "forecast", sym, micro, time: timeScaleOf(sym) }))
    .then((res) => {
      analysis.forecasts[sym] = res.forecast;
      analysis.timelines[sym] = res.timeline;
      analysis.meta[sym] = res.meta;
      analysis.lastForecast[sym] = Date.now();
      analysis.dirty.delete(sym);
      analysis.summaryText[sym] = res.forecast
        ? buildSummaryText(sym, res.forecast, riskNote(analysis.micro[sym]))
        : `${sym}: not enough data to search for analogs.`;
      hooks.onForecast?.(sym, res.forecast);
    })
    .catch((e) => analysis.log(`[analysis] ${sym} forecast: ${e.message}`))
    .finally(() => inflight.delete(`f:${sym}`));
}

export function requestBacktest(sym, hooks = {}) {
  if (inflight.has(`b:${sym}`)) return;
  inflight.add(`b:${sym}`);
  lastBacktestAt[sym] = Date.now();
  dispatch({ job: "backtest", sym, time: timeScaleOf(sym) })
    .then((res) => {
      analysis.backtests[sym] = res.backtest;
      noteBacktestTry(sym, !!res.backtest?.computed, res.backtest?.note);
      hooks.onBacktest?.(sym, res.backtest);
    })
    .catch((e) => {
      // used to be swallowed: a lost backtest then blocked `ready` forever
      analysis.log(`[analysis] ${sym} backtest: ${e.message}`);
      noteBacktestTry(sym, false, e.message);
    })
    .finally(() => inflight.delete(`b:${sym}`));
}

/** Count attempts; after BACKTEST_MAX_TRIES a symbol stops blocking readiness. */
function noteBacktestTry(sym, computed, why) {
  if (computed) {
    analysis.backtestGaveUp[sym] = false;
    return;
  }
  analysis.backtestTries[sym] = (analysis.backtestTries[sym] || 0) + 1;
  if (analysis.backtestTries[sym] >= BACKTEST_MAX_TRIES) {
    analysis.backtestGaveUp[sym] = true;
    analysis.log(`[analysis] ${sym} backtest unavailable after ${BACKTEST_MAX_TRIES} attempts (${why || "no data"}) — no longer blocking readiness`);
  }
}

// ---------------------------------------------------------------- main loop

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastBacktestAt = {};
let backtestsQueued = false;

/** Mark symbol(s) for immediate re-analysis (default: all). */
export function markDirty(sym) {
  if (sym) analysis.dirty.add(sym);
  else for (const id of IDS) analysis.dirty.add(id);
}

/** Selected asset on the dashboard (§C5): it is re-analysed every ~60 s,
 *  the rest of the universe round-robins every 15 minutes. */
export function setFocusSymbol(sym) {
  if (sym && IDS.includes(sym)) analysis.focus = sym;
}
analysis.focus = "BTC";

/** Runs until killed; calls hooks after meaningful events so the server can broadcast. */
export async function startAnalysis(hooks = {}) {
  const log = hooks.log || console.log;
  analysis.log = log;
  for (let i = 0; i < WORKERS; i++) spawnWorker(i);
  log(`[analysis] ${WORKERS} worker threads ready`);

  while (true) {
    try {
      const now = Date.now();

      // forecasts: per cadence (§C5). The selected asset — every ~60 s (dirty or TTL);
      // everyone else — a strict round-robin: at most ONE stale symbol per 5 s tick,
      // each refreshed at least every 15 min. A dirty flag from a fresh 1m candle must
      // NOT force an out-of-turn recompute for the idle universe (it would defeat C5).
      for (const sym of IDS) {
        const last = analysis.forecasts[sym]?.computedAt || analysis.lastForecast[sym] || 0;
        const never = analysis.forecasts[sym] === undefined; // boot batch — backtests wait for it
        const focus = sym === analysis.focus;
        if (never || (focus && (analysis.dirty.has(sym) || now - last > FORECAST_TTL))) {
          requestForecast(sym, { onForecast: hooks.onForecast });
        }
      }
      const stale = IDS.filter((s) => {
        if (s === analysis.focus) return false;
        const last = analysis.forecasts[s]?.computedAt || analysis.lastForecast[s] || 0;
        return now - last > FORECAST_IDLE_TTL && !inflight.has(`f:${s}`);
      });
      if (stale.length) requestForecast(stale[0], { onForecast: hooks.onForecast });

      // when the first forecast batch is complete → queue the backtests.
      // `null` means "computed, not enough data"; undefined means "never ran".
      // Treating null as pending (as before) meant one short-history coin
      // blocked the backtest of all eight, forever.
      if (!backtestsQueued && IDS.every((id) => analysis.forecasts[id] !== undefined)) {
        backtestsQueued = true;
        for (const id of IDS) requestBacktest(id, { onBacktest: hooks.onBacktest });
        log("[analysis] initial forecasts ready — starting the walk-forward backtest");
      }

      // periodic single-symbol backtest refresh, spread over time
      if (backtestsQueued) {
        const isPending = (id) => !analysis.backtests[id]?.computed && !analysis.backtestGaveUp[id];
        for (const id of IDS) {
          if (!isPending(id)) continue;
          // anything still pending after BACKTEST_RETRY is re-asked (worker crash,
          // transient error) instead of waiting for a refresh that needs `ready`
          if (now - (lastBacktestAt[id] || 0) > BACKTEST_RETRY && !inflight.has(`b:${id}`)) {
            requestBacktest(id, { onBacktest: hooks.onBacktest });
          }
        }
        const pendingCount = IDS.filter(isPending).length;
        if (pendingCount === 0 && !analysis.ready) {
          analysis.ready = true;
          log("[analysis] backtest ready for all coins");
          hooks.onReady?.();
        }
        if (analysis.ready && now - Math.max(...IDS.map((id) => lastBacktestAt[id] || 0)) > BACKTEST_REFRESH) {
          const pick = IDS[Math.floor(Math.random() * IDS.length)];
          requestBacktest(pick, { onBacktest: hooks.onBacktest });
        }
      }

      hooks.onCycle?.(analysis);
    } catch (e) {
      log(`[analysis] loop error: ${e.message}`);
    }
    await sleep(5000);
  }
}

export { IDS };
export const SYMBOL_IDS = SYMBOLS.map((s) => s.id);
