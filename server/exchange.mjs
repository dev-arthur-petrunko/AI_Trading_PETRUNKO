// Binance / Bybit market access: REST + multiplexed WebSocket with health tracking and failover.
// Multi-asset (spec v3 §C2): crypto trades on the SPOT market; stocks / metals / energy / ETFs
// are perpetual futures (Binance USDⓈ-M fapi + Bybit linear) with the same code path.
import WebSocket from "ws";
import { ASSETS } from "./universe.mjs";

export const SYMBOLS = ASSETS.map((a) => ({
  id: a.id,
  cls: a.cls,
  name: a.name,
  binance: a.bnc, // spot pair (crypto) or fapi symbol (tradfi) — both share the *USDT form
  bybit: a.bb, // null → the instrument is not listed on Bybit
  cg: a.cg, // CoinGecko id (crypto deep history only)
  yh: a.yh, // Yahoo Finance ticker (tradfi adjusted-close history)
  crypto: a.cls === "CRYPTO",
}));
export const IDS = SYMBOLS.map((s) => s.id);
export const CRYPTO_IDS = SYMBOLS.filter((s) => s.crypto).map((s) => s.id);
export const CG_IDS = SYMBOLS.filter((s) => s.cg).map((s) => s.cg).join(",");

export const TF = {
  "1m": { bnc: "1m", bb: "1" },
  "5m": { bnc: "5m", bb: "5" },
  "1h": { bnc: "1h", bb: "60" },
  "1d": { bnc: "1d", bb: "D" },
};

const BNC_REST = ["https://api.binance.com", "https://data-api.binance.vision"];
const FAPI_REST = "https://fapi.binance.com"; // USDⓈ-M futures (equities / commodities)
const BB_REST = "https://api.bybit.com";

export const state = {
  source: "auto", // auto | binance | bybit
  alive: { binance: false, bybit: false },
  latency: { binance: 0, bybit: 0 },
  lastMsg: { binance: 0, bybit: 0 },
  wsUp: { binance: false, bybit: false },
  stats: {}, // { BTC: { price, chg, high, low, vol, src, ts } }
};

export function activeSource() {
  if (state.source === "binance") return "binance";
  if (state.source === "bybit") return "bybit";
  if (state.alive.binance || state.wsUp.binance) return "binance";
  if (state.alive.bybit || state.wsUp.bybit) return "bybit";
  return "binance";
}

export function setSource(s) {
  if (["auto", "binance", "bybit"].includes(s)) state.source = s;
  return state.source;
}

// ---------------------------------------------------------------- REST plumbing

async function jget(url, ms = 9000) {
  const ac = new AbortController();
  const tm = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { signal: ac.signal, headers: { "User-Agent": "ai-trading-petrunko/1.0" } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(tm);
  }
}

function mapKlines(arr) {
  // both shapes: [t, o, h, l, c, v, ...]
  const out = arr.map((k) => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }));
  out.sort((a, b) => a.t - b.t);
  return out;
}

const getAssetRow = (id) => SYMBOLS.find((x) => x.id === id);

async function bncKlines(pair, interval, start, end, limit = 1000) {
  let lastErr;
  for (const host of BNC_REST) {
    try {
      let url = `${host}/api/v3/klines?symbol=${pair}&interval=${interval}&limit=${limit}`;
      if (start) url += `&startTime=${start}`;
      if (end) url += `&endTime=${end}`;
      const t0 = Date.now();
      const arr = await jget(url);
      state.latency.binance = Date.now() - t0;
      state.alive.binance = true;
      return mapKlines(arr);
    } catch (e) {
      lastErr = e;
    }
  }
  state.alive.binance = false;
  throw lastErr ?? new Error("binance down");
}

/** USDⓈ-M futures klines (tradfi: NVDA / XAU / WTI …). Same response shape as spot. */
async function fapiKlines(pair, interval, start, end, limit = 1000) {
  let url = `${FAPI_REST}/fapi/v1/klines?symbol=${pair}&interval=${interval}&limit=${limit}`;
  if (start) url += `&startTime=${start}`;
  if (end) url += `&endTime=${end}`;
  const t0 = Date.now();
  const arr = await jget(url);
  state.latency.binance = Date.now() - t0;
  state.alive.binance = true;
  return mapKlines(arr);
}

async function bbKlines(pair, interval, start, end, limit = 1000, category = "spot") {
  // tradfi (NVDA/PEP/…) is listed as a LINEAR perp, crypto as spot
  let url = `${BB_REST}/v5/market/kline?category=${category}&symbol=${pair}&interval=${interval}&limit=${limit}`;
  if (start) url += `&startTime=${start}`;
  if (end) url += `&endTime=${end}`;
  const t0 = Date.now();
  const j = await jget(url);
  state.latency.bybit = Date.now() - t0;
  state.alive.bybit = true;
  if (j.retCode !== 0 || !j.result?.list) throw new Error(j.retMsg || "bybit kline");
  return mapKlines(j.result.list.slice().reverse());
}

/** Fetch candles for tf from a source, with automatic failover (auto = prefer alive binance). */
export async function klines(id, tf, start, end) {
  const s = getAssetRow(id);
  if (!s) throw new Error("unknown symbol");
  const order = state.source === "bybit" ? ["bybit", "binance"]
    : state.source === "binance" ? ["binance", "bybit"]
    : ["binance", "bybit"];
  const hasBb = !!s.bybit;
  let lastErr;
  for (const src of order) {
    try {
      if (src === "bybit") {
        if (!hasBb) continue;
        return { src, rows: await bbKlines(s.bybit, TF[tf].bb, start, end, 1000, s.crypto ? "spot" : "linear") };
      }
      if (!s.binance) continue; // Bybit-only listing (PEP/MA/…)
      // binance: crypto → spot, tradfi → USDⓈ-M futures
      const rows = s.crypto
        ? await bncKlines(s.binance, TF[tf].bnc, start, end)
        : await fapiKlines(s.binance, TF[tf].bnc, start, end);
      return { src: "binance", rows };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr ?? new Error("no data");
}

/** 24h stats for all symbols from both sources (raw), used by the ticker poller. */
export async function fetchStatsAll() {
  const out = {};
  const put = (id, patch) => { if (out[id]) out[id] = { ...out[id], ...patch }; else out[id] = patch; };

  const jobs = [];

  // Binance spot 24h tickers (crypto)
  jobs.push(
    (async () => {
      const list = CRYPTO_IDS.map((id) => getAssetRow(id).binance);
      const q = encodeURIComponent(`[${list.map((s) => `"${s}"`).join(",")}]`);
      const j = await jget(`${BNC_REST[0]}/api/v3/ticker/24hr?symbols=${q}`);
      const m = {};
      for (const t of j) m[t.symbol] = t;
      for (const id of CRYPTO_IDS) {
        const t = m[getAssetRow(id).binance];
        if (t) put(id, { price: +t.lastPrice, chg: +t.priceChangePercent, high: +t.highPrice, low: +t.lowPrice, vol: +t.quoteVolume, src: "binance" });
      }
      state.alive.binance = true;
    })().catch(() => { state.alive.binance = false; }),
  );

  // Binance USDⓈ-M futures 24h tickers (tradfi). The `symbols` filter is ignored by
  // fapi (it answers with the whole market, 800+ rows) → one single-symbol request per
  // asset, all in parallel (weight ≈5 each, ≈100/min — well under the limit).
  jobs.push(
    (async () => {
      const rows = await Promise.all(
        SYMBOLS.filter((s) => !s.crypto && s.binance).map((s) =>
          jget(`${FAPI_REST}/fapi/v1/ticker/24hr?symbol=${s.binance}`)
            .then((t) => ({ s, t }))
            .catch(() => null),
        ),
      );
      for (const row of rows) {
        if (!row?.t) continue;
        const { s, t } = row;
        put(s.id, { price: +t.lastPrice, chg: +t.priceChangePercent, high: +t.highPrice, low: +t.lowPrice, vol: +t.quoteVolume, src: "binance" });
      }
      state.alive.binance = true;
    })().catch(() => { state.alive.binance = false; }),
  );

  // Bybit spot tickers (crypto alt price / fallback)
  jobs.push(
    (async () => {
      const j = await jget(`${BB_REST}/v5/market/tickers?category=spot`);
      if (j.retCode !== 0) throw new Error(j.retMsg);
      const m = new Map(j.result.list.map((t) => [t.symbol, t]));
      for (const id of CRYPTO_IDS) {
        const t = m.get(getAssetRow(id).bybit);
        if (t) {
          if (out[id]?.src === "binance") put(id, { altPrice: +t.lastPrice });
          else put(id, { price: +t.lastPrice, chg: +t.price24hPcnt * 100, high: +t.highPrice24h, low: +t.lowPrice24h, vol: +t.turnover24h, src: "bybit" });
        }
      }
      state.alive.bybit = true;
    })().catch(() => { state.alive.bybit = false; }),
  );

  // Bybit linear tickers (tradfi alt price / fallback when Binance is down)
  jobs.push(
    (async () => {
      const j = await jget(`${BB_REST}/v5/market/tickers?category=linear`);
      if (j.retCode !== 0) throw new Error(j.retMsg);
      const m = new Map(j.result.list.map((t) => [t.symbol, t]));
      for (const s of SYMBOLS.filter((x) => !x.crypto && x.bybit)) {
        const t = m.get(s.bybit);
        if (t) {
          if (out[s.id]?.src === "binance") put(s.id, { altPrice: +t.lastPrice });
          else put(s.id, { price: +t.lastPrice, chg: +t.price24hPcnt * 100, high: +t.highPrice24h, low: +t.lowPrice24h, vol: +t.turnover24h, src: "bybit" });
        }
      }
      state.alive.bybit = true;
    })().catch(() => { state.alive.bybit = false; }),
  );

  await Promise.all(jobs);
  for (const [k, v] of Object.entries(out)) state.stats[k] = v;
  return state.stats;
}

/** Order book top levels; imbalance = (bidVol - askVol) / (bidVol + askVol) on top 20 levels. */
export async function fetchDepth(id) {
  const s = getAssetRow(id);
  if (!s) throw new Error("unknown symbol");
  const norm = (bidsRaw, asksRaw) => {
    const bids = bidsRaw.slice(0, 20).map(([p, q]) => [+p, +q]);
    const asks = asksRaw.slice(0, 20).map(([p, q]) => [+p, +q]);
    const bv = bids.reduce((a, [, q], i) => a + q * bids[i][0], 0);
    const av = asks.reduce((a, [, q], i) => a + q * asks[i][0], 0);
    return { bids, asks, imbalance: bv + av ? (bv - av) / (bv + av) : 0 };
  };
  try {
    if (!s.binance) throw new Error("binance-unavailable");
    const url = s.crypto
      ? `${BNC_REST[0]}/api/v3/depth?symbol=${s.binance}&limit=20`
      : `${FAPI_REST}/fapi/v1/depth?symbol=${s.binance}&limit=20`;
    const j = await jget(url);
    return { src: "binance", ts: Date.now(), ...norm(j.bids, j.asks) };
  } catch {
    if (!s.bybit) throw new Error("no depth source");
    // spot book for crypto, linear book for tradfi (1/50/200 are the linear depths)
    const cat = s.crypto ? "spot" : "linear";
    const j = await jget(`${BB_REST}/v5/market/orderbook?category=${cat}&symbol=${s.bybit}&limit=50`);
    if (j.retCode !== 0) throw new Error(j.retMsg);
    return { src: "bybit", ts: Date.now(), ...norm(j.result.b, j.result.a) };
  }
}

/** Perp funding rate + open interest change. Bybit linear first, Binance fapi as the
 *  fallback (some tradfi instruments are Binance-only, e.g. platinum / natgas).
 *  Spec §C3: tradfi funding thresholds are scaled per class — a raw −0.5% carry on
 *  natgas vs ~0 on equities would skew every class forever, so tradfi votes receive
 *  `fundZ` = (last − median(baseline)) / robust-spread of its own recent history. */
export async function fetchMicro(id) {
  const s = getAssetRow(id);
  const out = {};
  const fromBinance = async () => {
    if (!s.binance) return; // Bybit-only listing (PEP/MA/…) — no fapi symbol
    try {
      const j = await jget(`${FAPI_REST}/fapi/v1/fundingRate?symbol=${s.binance}&limit=100`);
      if (Array.isArray(j) && j[0]) {
        out.funding = +j[j.length - 1].fundingRate;
        if (!s.crypto) out.fundZ = robustZ(j.map((x) => +x.fundingRate));
      }
    } catch (e) {
      report(`funding(fapi) ${id}: ${e.message}`);
    }
    try {
      const j = await jget(`${FAPI_REST}/futures/data/openInterestHist?symbol=${s.binance}&period=1h&limit=26`);
      if (Array.isArray(j) && j.length >= 25) {
        const last = +j[j.length - 1].sumOpenInterest;
        const ref = +j[0].sumOpenInterest;
        if (ref > 0) out.oiChange = (last - ref) / ref;
        out.oi = last;
      }
    } catch (e) {
      report(`openInterest(fapi) ${id}: ${e.message}`);
    }
  };
  if (s.bybit) {
    try {
      const j = await jget(`${BB_REST}/v5/market/funding/history?category=linear&symbol=${s.bybit}&limit=100`);
      if (j.retCode === 0 && j.result?.list?.length) {
        const list = j.result.list.slice().reverse(); // ascending by time
        out.funding = +list[list.length - 1].fundingRate;
        if (!s.crypto) out.fundZ = robustZ(list.map((x) => +x.fundingRate));
      }
    } catch (e) {
      report(`funding ${id}: ${e.message}`);
    }
    try {
      const j = await jget(`${BB_REST}/v5/market/open-interest?category=linear&symbol=${s.bybit}&interval=1h&limit=26`);
      if (j.retCode === 0 && j.result?.list?.length >= 25) {
        const l = j.result.list.slice().reverse(); // ascending by time
        const last = +l[l.length - 1].openInterest;
        const ref = +l[l.length - 25].openInterest;
        if (ref > 0) out.oiChange = (last - ref) / ref;
        out.oi = last;
      }
    } catch (e) {
      report(`openInterest ${id}: ${e.message}`);
    }
  }
  if (out.funding === undefined || out.oiChange === undefined) await fromBinance();
  return out;
}

/** Robust z of the newest value against its rolling baseline (median + MAD), |z| ≤ 3. */
function robustZ(history) {
  const v = history.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length < 5) return undefined;
  const med = v[Math.floor(v.length / 2)];
  const dev = v.map((x) => Math.abs(x - med)).sort((a, b) => a - b);
  const mad = dev[Math.floor(dev.length / 2)] || 1e-9;
  const z = (history[history.length - 1] - med) / (1.4826 * mad);
  return Math.max(-3, Math.min(3, z));
}

export async function ping(source) {
  try {
    const t0 = Date.now();
    if (source === "binance") await jget(`${BNC_REST[0]}/api/v3/ping`, 5000);
    else await jget(`${BB_REST}/v5/market/time`, 5000);
    state.latency[source] = Date.now() - t0;
    state.alive[source] = true;
    return true;
  } catch {
    state.alive[source] = false;
    return false;
  }
}

// ---------------------------------------------------------------- WebSocket feeds

let cb = {};
let bncHost = 0;
let bncFail = 0;
let timers = [];
let reconnects = [];
let stopped = false;

/** Feed-level errors used to disappear into `catch {}` — send them to the server log.
 *  Rate-limited per prefix: a dead network must not spam 100k identical lines
 *  (the long-run log died with 124k `AggregateError` rows). */
const reportSeen = new Map();
function report(msg) {
  const now = Date.now();
  const key = msg.slice(0, 48);
  if (now - (reportSeen.get(key) || 0) < 5000) return; // one line per 5 s per prefix
  if (reportSeen.size > 300) {
    for (const [k, t] of reportSeen) if (now - t > 300000) reportSeen.delete(k); // drop stale
    if (reportSeen.size > 1000) reportSeen.clear(); // hard cap — the logger must not leak either
  }
  reportSeen.set(key, now);
  if (cb.onError) cb.onError(msg);
  else console.warn(`[exchange] ${msg}`);
}

/** ONE pending reconnect timer per feed (`key`) — failures never stack timers,
 *  and the slot is shared, so a new schedule supersedes the old one. */
function schedule(key, fn, ms) {
  if (feedTimer[key]) {
    clearTimeout(feedTimer[key]);
    feedTimer[key] = null;
  }
  const t = setTimeout(() => {
    reconnects = reconnects.filter((x) => x !== t);
    feedTimer[key] = null;
    if (!stopped) fn();
  }, ms);
  feedTimer[key] = t;
  reconnects.push(t);
  return t;
}

/** Exponential backoff with jitter, capped at 60 s — never a tight reconnect loop. */
function backoff(fails, base = 1500) {
  return Math.min(60_000, base * Math.min(2 ** Math.min(Math.max(fails, 1), 5), 32)) + Math.random() * 1000;
}

let bncWs = null;
let bncFutWs = null;
let bbWs = null;
let bbLinWs = null;
const feedTimer = {}; // feedKey -> single pending reconnect timer
let bncFutFail = 0;
let bbSpotFail = 0;
let bbLinFail = 0;

function makeWs(url, onOpen, onMsg, onFail) {
  const ws = new WebSocket(url);
  let failed = false;
  ws.on("open", () => onOpen(ws));
  ws.on("message", (d) => {
    try {
      onMsg(ws, JSON.parse(d.toString()));
    } catch (e) {
      report(`ws message: ${e.message}`);
    }
  });
  ws.on("error", (e) => report(`ws error: ${e?.message || e}`));
  // fail exactly once per socket: a socket we closed ourselves (stopFeeds / a
  // replacement) must never start another reconnect chain — that cascade grew
  // to 69k reconnects in 24 min and OOM'd the server.
  ws.on("close", () => {
    if (failed) return;
    failed = true;
    onFail(ws);
  });
  ws._dead = () => {
    if (failed) return;
    failed = true; // closed on purpose → close handler won't schedule
    try {
      clearInterval(ws._ping); // keep-alive must die with the socket (leak otherwise)
      ws.removeAllListeners("open");
      ws.removeAllListeners("message");
      ws.removeAllListeners("error");
      ws.removeAllListeners("close");
      ws.terminate();
    } catch {}
  };
  return ws;
}

/** Close + drop a socket so a replacement can't double up with it. */
function retire(ws) {
  if (!ws) return;
  try {
    ws._dead?.();
  } catch {}
}

const spotAssets = () => SYMBOLS.filter((s) => s.crypto);
const futAssets = () => SYMBOLS.filter((s) => !s.crypto);

function connectBinanceSpot() {
  if (stopped) return;
  retire(bncWs);
  const streams = [];
  for (const s of spotAssets()) {
    const l = s.binance.toLowerCase();
    streams.push(`${l}@kline_1m`, `${l}@trade`, `${l}@depth20`);
  }
  const host = bncHost === 0 ? "wss://stream.binance.com:9443" : "wss://data-stream.binance.vision";
  bncWs = makeWs(
    `${host}/stream?streams=${streams.join("/")}`,
    (ws) => {
      state.wsUp.binance = true;
      state.alive.binance = true;
      bncFail = 0;
      cb.onWs && cb.onWs("binance", true);
      void ws;
    },
    (_ws, msg) => {
      state.lastMsg.binance = Date.now();
      handleBinance(msg, "spot");
    },
    () => {
      state.wsUp.binance = false;
      cb.onWs && cb.onWs("binance", false);
      bncFail++;
      if (bncFail >= 2) { bncHost = bncHost === 0 ? 1 : 0; bncFail = 0; }
      schedule("bin-spot", connectBinanceSpot, backoff(bncFail));
    },
  );
}

function connectBinanceFut() {
  if (stopped) return;
  retire(bncFutWs);
  const fstreams = [];
  for (const s of futAssets()) {
    if (!s.binance) continue; // Bybit-only listings (PEP/MA/…) stream from the linear socket
    const l = s.binance.toLowerCase();
    // kline_1m on fstream is quiet for equities → candles are topped up over REST;
    // trade + depth20 drive the live price and the book.
    fstreams.push(`${l}@trade`, `${l}@depth20@100ms`);
  }
  if (!fstreams.length) return;
  bncFutWs = makeWs(
    `wss://fstream.binance.com/stream?streams=${fstreams.join("/")}`,
    (ws) => {
      state.wsUp.binance = true;
      state.alive.binance = true;
      bncFutFail = 0;
      void ws;
    },
    (_ws, msg) => {
      state.lastMsg.binance = Date.now();
      handleBinance(msg, "futures");
    },
    () => {
      // futures failure must NOT touch the spot socket (the old code re-ran
      // connectBinance here and duplicated the spot feed into a hot loop)
      bncFutFail++;
      schedule("bin-fut", connectBinanceFut, backoff(bncFutFail, 3000));
    },
  );
}

/** Boot both Binance feeds (independent reconnect loops after this). */
function connectBinance() {
  connectBinanceSpot();
  connectBinanceFut();
}

function handleBinance(msg, kind) {
  const { stream, data } = msg || {};
  if (!stream || !data) return;
  const [pair, event] = stream.split("@");
  const s = SYMBOLS.find((x) => x.binance && x.binance.toLowerCase() === pair);
  if (!s) return;
  const id = s.id;
  if (event === "trade") {
    cb.onTrade?.(id, { t: +data.T, p: +data.p, q: +data.q, side: data.m ? "sell" : "buy", src: "binance" });
  } else if (event.startsWith("kline_")) {
    const k = data.k;
    cb.onM1?.(id, { t: +k.t, o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v, closed: !!k.x }, "binance");
  } else if (event.startsWith("depth")) {
    // spot partial book = bids/asks arrays; futures diff book = b/a DELTAS
    // (qty 0 removes the level) → maintain the book exactly like the Bybit path
    if (data.b || data.a) applyFapiBook(s, data, event);
    else cb.onDepth?.(id, data.bids.map((r) => [+r[0], +r[1]]), data.asks.map((r) => [+r[0], +r[1]]), Date.now(), "binance");
  }
  void kind;
}

const fapiBooks = new Map(); // pair -> { bids: Map<price,qty>, asks: Map<price,qty> }

function applyFapiBook(s, data, event) {
  if (event.startsWith("depth20@")) {
    // @depth20@100ms pushes a FULL top-20 snapshot every message (verified live)
    const bids = data.b.map((r) => [+r[0], +r[1]]);
    const asks = data.a.map((r) => [+r[0], +r[1]]);
    if (!bids.length && !asks.length) return;
    cb.onDepth?.(s.id, bids.slice(0, 20), asks.slice(0, 20), Date.now(), "binance");
    return;
  }
  // diff-depth deltas (qty 0 removes the level) → keep the book like the Bybit path
  let st = fapiBooks.get(s.binance);
  if (!st) {
    st = { bids: new Map(), asks: new Map() };
    fapiBooks.set(s.binance, st);
  }
  const upd = (m, rows) => {
    for (const row of rows || []) {
      const p = +row[0], q = +row[1];
      if (!Number.isFinite(p) || p <= 0) continue;
      if (q === 0) m.delete(p);
      else if (Number.isFinite(q)) m.set(p, q);
    }
  };
  upd(st.bids, data.b);
  upd(st.asks, data.a);
  const top = (m, desc) => [...m.entries()].sort((x, y) => (desc ? y[0] - x[0] : x[0] - y[0])).slice(0, 20);
  const bids = top(st.bids, true);
  const asks = top(st.asks, false);
  if (!bids.length && !asks.length) return;
  cb.onDepth?.(s.id, bids, asks, Date.now(), "binance");
}

function connectBybitSpot() {
  if (stopped) return;
  retire(bbWs);
  const args = spotAssets().flatMap((s) => [`kline.1.${s.bybit}`, `publicTrade.${s.bybit}`, `orderbook.50.${s.bybit}`]);
  if (!args.length) return;
  bbWs = makeWs(
    "wss://stream.bybit.com/v5/public/spot",
    (ws) => {
      state.wsUp.bybit = true;
      state.alive.bybit = true;
      ws.send(JSON.stringify({ op: "subscribe", args }));
      ws._ping = setInterval(() => { try { ws.send(JSON.stringify({ op: "ping" })); } catch {} }, 20000);
      bbSpotFail = 0;
      cb.onWs && cb.onWs("bybit", true);
    },
    (_ws, msg) => {
      state.lastMsg.bybit = Date.now();
      if (msg?.topic) handleBybit(msg, "spot");
    },
    (ws) => {
      clearInterval(ws._ping);
      state.wsUp.bybit = false;
      cb.onWs && cb.onWs("bybit", false);
      bbSpotFail++;
      schedule("bb-spot", connectBybitSpot, backoff(bbSpotFail));
    },
  );
}

function connectBybitLinear() {
  if (stopped) return;
  retire(bbLinWs);
  // linear socket (tradfi perps) — independent of the spot loop above
  const largs = futAssets().filter((s) => s.bybit).flatMap((s) => [`kline.1.${s.bybit}`, `publicTrade.${s.bybit}`, `orderbook.50.${s.bybit}`]);
  if (!largs.length) return;
  bbLinWs = makeWs(
    "wss://stream.bybit.com/v5/public/linear",
    (ws) => {
      state.alive.bybit = true;
      ws.send(JSON.stringify({ op: "subscribe", args: largs }));
      ws._ping = setInterval(() => { try { ws.send(JSON.stringify({ op: "ping" })); } catch {} }, 20000);
      bbLinFail = 0;
    },
    (_ws, msg) => {
      state.lastMsg.bybit = Date.now();
      if (msg?.topic) handleBybit(msg, "linear");
    },
    (ws) => {
      clearInterval(ws._ping);
      bbLinFail++;
      schedule("bb-lin", connectBybitLinear, backoff(bbLinFail, 3000));
    },
  );
}

/** Boot both Bybit feeds (independent reconnect loops after this). */
function connectBybit() {
  connectBybitSpot();
  connectBybitLinear();
}

function handleBybit(msg, category) {
  const parts = msg.topic.split(".");
  const kind = parts[0];
  const pair = parts[parts.length - 1];
  const s = SYMBOLS.find((x) => x.bybit === pair);
  if (!s) return;
  const id = s.id;
  if (kind === "publicTrade") {
    for (const d of msg.data || [])
      cb.onTrade?.(id, { t: +d.T, p: +d.p, q: +d.v, side: d.S === "Buy" ? "buy" : "sell", src: "bybit" });
  } else if (kind === "kline") {
    for (const d of msg.data || [])
      cb.onM1?.(id, { t: +d.start, o: +d.open, h: +d.high, l: +d.low, c: +d.close, v: +d.volume, closed: !!d.confirm }, "bybit");
  } else if (kind === "orderbook") {
    if (msg.type === "snapshot" || msg.type === "delta") applyBybitBook(id, category, msg);
  }
}

// Bybit streams a snapshot and then incremental deltas — treating a delta as a full
// book (old behaviour) threw away untouched levels, and a qty of "0" (level removal)
// was kept as a zero-quantity level, so the imbalance was simply wrong.
const bookState = new Map(); // key (id:category) -> { bids: Map<price, qty>, asks: Map<price, qty> }

function applyBybitBook(id, category, msg) {
  const key = `${id}:${category}`;
  const d = msg.data || {};
  let st = bookState.get(key);
  if (msg.type === "snapshot" || !st) {
    st = { bids: new Map(), asks: new Map() };
    bookState.set(key, st);
  }
  const upd = (m, rows) => {
    for (const row of rows || []) {
      const price = +row[0];
      const qty = +row[1];
      if (!Number.isFinite(price) || price <= 0) continue;
      if (qty === 0) m.delete(price);
      else if (Number.isFinite(qty)) m.set(price, qty);
    }
  };
  upd(st.bids, d.b);
  upd(st.asks, d.a);
  const top = (m, desc) =>
    [...m.entries()]
      .sort((a, b) => (desc ? b[0] - a[0] : a[0] - b[0]))
      .slice(0, 20);
  const bids = top(st.bids, true);
  const asks = top(st.asks, false);
  if (!bids.length && !asks.length) return;
  const raw = Number(msg.ts) || Date.now();
  cb.onDepth?.(id, bids, asks, raw < 1e12 ? raw * 1000 : raw, "bybit"); // bybit may report seconds
}

export function startFeeds(hooks) {
  cb = hooks || {};
  stopped = false;
  connectBinance();
  connectBybit();
  // health + 24h stats
  const health = async () => {
    const a = await ping("binance");
    const b = await ping("bybit");
    cb.onHealth?.({ ...state.alive, latency: state.latency });
    if (!a && !b) cb.onDegraded?.();
  };
  health();
  const stats = async () => { await fetchStatsAll(); cb.onStats?.(state.stats); };
  stats();
  timers.push(setInterval(health, 20000));
  timers.push(setInterval(stats, 15000));
}

export function stopFeeds() {
  stopped = true;
  timers.forEach(clearInterval);
  timers = [];
  reconnects.forEach(clearTimeout);
  reconnects = [];
  for (const k of Object.keys(feedTimer)) {
    clearTimeout(feedTimer[k]);
    feedTimer[k] = null;
  }
  retire(bncWs);
  retire(bncFutWs);
  retire(bbWs);
  retire(bbLinWs);
}

// ---------------------------------------------------------------- auxiliary free APIs

/** Fear & Greed index (alternative.me, free, no key). */
export async function fetchFng(limit = 60) {
  const j = await jget(`https://api.alternative.me/fng/?limit=${limit}&format=json`, 8000);
  const d = j?.data || [];
  if (!d.length) throw new Error("fng empty");
  return {
    value: +d[0].value,
    label: d[0].value_classification,
    updatedAt: +d[0].timestamp * 1000,
    history: d.slice().reverse().map((x) => ({ t: +x.timestamp * 1000, v: +x.value })),
  };
}

/**
 * VIX for tradfi assets (spec §C3/§C4): Fear & Greed is crypto-only, so stocks /
 * metals / energy show the CBOE volatility index instead. `value` on the 0..100 gauge
 * = 100 − percentile of the current VIX within the last year (high value = calm);
 * raw level travels in `raw` for the caption.
 */
export async function fetchVix() {
  const j = await jget(
    "https://query1.finance.yahoo.com/v8/finance/chart/%5EVIX?range=1y&interval=1d",
    10000,
  );
  const r = j?.chart?.result?.[0];
  if (!r) throw new Error("vix empty");
  const ts = r.timestamp || [];
  const close = r.indicators?.quote?.[0]?.close || [];
  const history = [];
  for (let i = 0; i < ts.length; i++) {
    if (Number.isFinite(close[i])) history.push({ t: ts[i] * 1000, v: close[i] });
  }
  if (!history.length) throw new Error("vix empty");
  const raw = history[history.length - 1].v;
  // percentile of a level within the sample: higher current VIX = more fear = lower value
  const toPct = (x) => Math.max(2, Math.min(98, 100 - Math.round((history.filter((h) => h.v < x).length / history.length) * 100)));
  return {
    raw,
    value: toPct(raw), // 0 = max fear, 100 = calm
    label: `VIX ${raw.toFixed(1)}`,
    updatedAt: history[history.length - 1].t,
    history: history.map((h) => ({ t: h.t, v: toPct(h.v) })),
    lo: Math.min(...history.map((h) => h.v)),
    hi: Math.max(...history.map((h) => h.v)),
  };
}

/** Rank of our crypto universe by market cap (CoinGecko /coins/markets, free, no key) → pill order. */
export async function fetchMarketRank() {
  const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${CG_IDS}` +
    `&order=market_cap_desc&per_page=${CRYPTO_IDS.length}&page=1`;
  const j = await jget(url, 9000);
  const byCg = new Map(SYMBOLS.filter((s) => s.cg).map((s) => [s.cg, s.id]));
  const out = [];
  for (const c of j) {
    const id = byCg.get(c.id);
    if (id) out.push({ id, mcap: c.market_cap, change: c.price_change_percentage_24h ?? 0 });
  }
  return out;
}
