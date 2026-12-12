// Universe of tradeable assets (spec v3 §C): a curated whitelist + capability flags
// + market-session calendar. Live listing is verified against Binance
// GET /fapi/v1/exchangeInfo (underlyingType: EQUITY | COMMODITY | INDEX) and
// Bybit GET /v5/market/instruments-info?category=linear; when an exchange does not
// expose `underlyingType` (Bybit), the manual whitelist below is the source of truth.

export const CLASSES = ["CRYPTO", "EQUITY", "METAL", "ENERGY", "INDEX"];

/** id — internal symbol; bnc/bb — exchange pairs; yh — Yahoo Finance deep-history ticker. */
const A = (id, cls, name, bnc, bb, yh, cg = null) => ({ id, cls, name, bnc, bb, yh, cg });

export const ASSETS = [
  // --- crypto (spot on both exchanges; deep history: exchange + CoinGecko) ---
  A("BTC", "CRYPTO", "Bitcoin", "BTCUSDT", "BTCUSDT", "BTC-USD", "bitcoin"),
  A("ETH", "CRYPTO", "Ethereum", "ETHUSDT", "ETHUSDT", "ETH-USD", "ethereum"),
  A("SOL", "CRYPTO", "Solana", "SOLUSDT", "SOLUSDT", "SOL-USD", "solana"),
  A("BNB", "CRYPTO", "BNB", "BNBUSDT", "BNBUSDT", "BNB-USD", "binancecoin"),
  A("XRP", "CRYPTO", "XRP", "XRPUSDT", "XRPUSDT", "XRP-USD", "ripple"),
  A("DOGE", "CRYPTO", "Dogecoin", "DOGEUSDT", "DOGEUSDT", "DOGE-USD", "dogecoin"),
  A("ADA", "CRYPTO", "Cardano", "ADAUSDT", "ADAUSDT", "ADA-USD", "cardano"),
  A("AVAX", "CRYPTO", "Avalanche", "AVAXUSDT", "AVAXUSDT", "AVAX-USD", "avalanche-2"),
  A("LINK", "CRYPTO", "Chainlink", "LINKUSDT", "LINKUSDT", "LINK-USD", "chainlink"),
  A("TRX", "CRYPTO", "TRON", "TRXUSDT", "TRXUSDT", "TRX-USD", "tron"),
  A("SUI", "CRYPTO", "Sui", "SUIUSDT", "SUIUSDT", "SUI-USD", "sui"),
  // --- stocks (USDⓈ-M TRADIFI perpetuals; deep history: Yahoo adjusted close) ---
  A("NVDA", "EQUITY", "NVIDIA", "NVDAUSDT", "NVDAUSDT", "NVDA"),
  A("TSLA", "EQUITY", "Tesla", "TSLAUSDT", "TSLAUSDT", "TSLA"),
  A("AAPL", "EQUITY", "Apple", "AAPLUSDT", "AAPLUSDT", "AAPL"),
  A("MSFT", "EQUITY", "Microsoft", "MSFTUSDT", "MSFTUSDT", "MSFT"),
  A("GOOGL", "EQUITY", "Alphabet", "GOOGLUSDT", "GOOGLUSDT", "GOOGL"),
  A("META", "EQUITY", "Meta", "METAUSDT", "METAUSDT", "META"),
  A("AMZN", "EQUITY", "Amazon", "AMZNUSDT", "AMZNUSDT", "AMZN"),
  A("ORCL", "EQUITY", "Oracle", "ORCLUSDT", "ORCLUSDT", "ORCL"),
  A("PLTR", "EQUITY", "Palantir", "PLTRUSDT", "PLTRUSDT", "PLTR"),
  A("COIN", "EQUITY", "Coinbase", "COINUSDT", "COINUSDT", "COIN"),
  A("MSTR", "EQUITY", "Strategy", "MSTRUSDT", "MSTRUSDT", "MSTR"),
  A("TSM", "EQUITY", "TSMC", "TSMUSDT", "TSMUSDT", "TSM"),
  // --- popular trading positions (spec §C1): blue chips, retail favourites ---
  A("KO", "EQUITY", "Coca-Cola", "KOUSDT", "KOUSDT", "KO"),
  A("PEP", "EQUITY", "PepsiCo", null, "PEPUSDT", "PEP"),
  A("V", "EQUITY", "Visa", "VUSDT", "VUSDT", "V"),
  A("MA", "EQUITY", "Mastercard", null, "MAUSDT", "MA"),
  A("AMD", "EQUITY", "AMD", "AMDUSDT", "AMDUSDT", "AMD"),
  A("INTC", "EQUITY", "Intel", "INTCUSDT", "INTCUSDT", "INTC"),
  A("AVGO", "EQUITY", "Broadcom", "AVGOUSDT", "AVGOUSDT", "AVGO"),
  A("QCOM", "EQUITY", "Qualcomm", "QCOMUSDT", "QCOMUSDT", "QCOM"),
  A("MU", "EQUITY", "Micron", "MUUSDT", "MUUSDT", "MU"),
  A("TXN", "EQUITY", "Texas Instruments", "TXNUSDT", "TXNUSDT", "TXN"),
  A("NFLX", "EQUITY", "Netflix", "NFLXUSDT", "NFLXUSDT", "NFLX"),
  A("DIS", "EQUITY", "Walt Disney", "DISUSDT", "DISUSDT", "DIS"),
  A("CRM", "EQUITY", "Salesforce", "CRMUSDT", "CRMUSDT", "CRM"),
  A("UBER", "EQUITY", "Uber", "UBERUSDT", "UBERUSDT", "UBER"),
  A("GME", "EQUITY", "GameStop", "GMEUSDT", "GMEUSDT", "GME"),
  A("AMC", "EQUITY", "AMC Entertainment", "AMCUSDT", "AMCUSDT", "AMC"),
  A("JPM", "EQUITY", "JPMorgan", "JPMUSDT", "JPMUSDT", "JPM"),
  A("GS", "EQUITY", "Goldman Sachs", "GSUSDT", "GSUSDT", "GS"),
  A("BAC", "EQUITY", "Bank of America", "BACUSDT", "BACUSDT", "BAC"),
  A("AXP", "EQUITY", "American Express", null, "AXPUSDT", "AXP"),
  A("XOM", "EQUITY", "Exxon Mobil", "XOMUSDT", "XOMUSDT", "XOM"),
  A("CVX", "EQUITY", "Chevron", null, "CVXUSDT", "CVX"),
  A("PFE", "EQUITY", "Pfizer", "PFEUSDT", "PFEUSDT", "PFE"),
  A("MRK", "EQUITY", "Merck", "MRKUSDT", "MRKUSDT", "MRK"),
  A("GILD", "EQUITY", "Gilead Sciences", null, "GILDUSDT", "GILD"),
  A("UNH", "EQUITY", "UnitedHealth", "UNHUSDT", "UNHUSDT", "UNH"),
  A("PG", "EQUITY", "Procter & Gamble", null, "PGUSDT", "PG"),
  A("COST", "EQUITY", "Costco", "COSTUSDT", "COSTUSDT", "COST"),
  A("WMT", "EQUITY", "Walmart", "WMTUSDT", "WMTUSDT", "WMT"),
  A("HD", "EQUITY", "Home Depot", "HDUSDT", "HDUSDT", "HD"),
  A("MCD", "EQUITY", "McDonald's", "MCDUSDT", "MCDUSDT", "MCD"),
  A("NKE", "EQUITY", "Nike", "NKEUSDT", "NKEUSDT", "NKE"),
  A("BA", "EQUITY", "Boeing", null, "BAUSDT", "BA"),
  A("GE", "EQUITY", "GE Aerospace", null, "GEUSDT", "GE"),
  A("T", "EQUITY", "AT&T", null, "TUSDT", "T"),
  A("CSCO", "EQUITY", "Cisco", "CSCOUSDT", "CSCOUSDT", "CSCO"),
  // --- metals ---
  A("XAU", "METAL", "Gold", "XAUUSDT", "XAUUSDT", "GC=F"),
  A("XAG", "METAL", "Silver", "XAGUSDT", "XAGUSDT", "SI=F"),
  A("XPT", "METAL", "Platinum", "XPTUSDT", null, "PL=F"),
  A("COPPER", "METAL", "Copper", "COPPERUSDT", null, "HG=F"),
  // --- energy (Binance USDⓈ-M commodities) ---
  A("WTI", "ENERGY", "Oil WTI", "CLUSDT", null, "CL=F"),
  A("BRENT", "ENERGY", "Oil Brent", "BZUSDT", null, "BZ=F"),
  A("NATGAS", "ENERGY", "Natural gas", "NATGASUSDT", null, "NG=F"),
  // --- indexes / ETF ---
  A("SPY", "INDEX", "S&P 500 ETF", "SPYUSDT", "SPYUSDT", "SPY"),
  A("QQQ", "INDEX", "Nasdaq 100 ETF", "QQQUSDT", "QQQUSDT", "QQQ"),
];

export const BY_ID = new Map(ASSETS.map((a) => [a.id, a]));
export const getAsset = (id) => BY_ID.get(String(id || "").toUpperCase()) || null;

/** Capability object (spec v3 §C4) — panels without a capability are hidden, not dashed. */
export function caps(a) {
  const crypto = a.cls === "CRYPTO";
  return {
    class: a.cls,
    name: a.name,
    quote: "USDT",
    hasOrderBook: true, // depth comes from the perp/spot book of the active exchange
    hasFunding: true, // every listed instrument here is a perpetual contract
    hasFNG: crypto, // alternative.me tracks crypto only
    hasVIX: !crypto, // tradfi assets fall back to the VIX fear index
    hasIntraday: true,
    daysPerYear: crypto ? 365 : 252, // spec §C3: trading days for tradfi
    tradingCalendar: !crypto, // horizons 7d/30d → 5/21 trading days
    priceSource: crypto ? "binance-spot/bybit-spot" : "binance-fapi/bybit-linear",
    historySource: crypto ? "exchange+coingecko" : "yahoo-adjusted",
    delayed: !crypto, // perp price ≠ underlying; the base market may be closed
    sessionCalendar: crypto ? "24/7" : a.cls === "METAL" || a.cls === "ENERGY" ? "futures" : "us-equity",
    perpNote: crypto ? null : "perp trades 24/7 · the underlying market may be closed; the contract price differs from the underlying asset",
    // official TradingView widget symbol (embed only, never parsed — §C2)
    tvSymbol: crypto
      ? `BINANCE:${a.bnc}`
      : a.cls === "METAL"
        ? a.id === "XAU" ? "OANDA:XAUUSD" : a.id === "XAG" ? "OANDA:XAGUSD" : `TVC:${a.id === "XPT" ? "PL" : "COPPER"}`
        : a.cls === "ENERGY"
          ? `NYMEX:${a.id === "WTI" ? "CL1!" : a.id === "BRENT" ? "OIL1!" : "NG1!"}`
          : `NASDAQ:${a.yh}`,
  };
}

// ---------------------------------------------------------------- session calendar

const NY = "America/New_York";
const dayIn = (t, tz) => {
  const s = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" }).format(t);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(s);
};
const partsIn = (t, tz) => {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hour: "2-digit", minute: "2-digit", month: "2-digit", day: "2-digit", year: "numeric", hour12: false,
  }).formatToParts(t);
  const g = (k) => p.find((x) => x.type === k)?.value ?? "0";
  return { hh: +g("hour") % 24, mm: +g("minute"), mo: +g("month"), dd: +g("day"), yy: +g("year") };
};

/** Easter Sunday (Anonymous Gregorian algorithm) — for Good Friday. */
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31), dd = ((h + l - 7 * m + 114) % 31) + 1;
  return { mo, dd };
}

/** US equity market holidays (NYSE / NASDAQ), rule-based per year (approximation:
 *  fixed dates + observed shifts are folded into the nearest weekday check). */
function usHoliday(y, mo, dd, weekday) {
  const e = easter(y);
  switch (true) {
    case mo === 1 && dd === 1: return true; // New Year's Day
    case mo === 1 && weekday === 1 && dd <= 3: return true; // …observed on Monday
    case mo === 1 && weekday === 1 && dd >= 15 && dd <= 21: return true; // MLK
    case mo === 2 && weekday === 1 && dd >= 15 && dd <= 21: return true; // Presidents' Day
    case mo === e.mo && dd === e.dd - 2: return true; // Good Friday = Easter − 2
    case mo === 5 && weekday === 1 && dd > 24: return true; // Memorial Day
    case mo === 6 && dd === 19: return true; // Juneteenth
    case mo === 7 && dd === 4: return true; // Independence Day
    case mo === 9 && weekday === 1 && dd <= 7: return true; // Labor Day
    case mo === 11 && weekday === 4 && dd >= 22 && dd <= 28: return true; // Thanksgiving
    case mo === 12 && dd === 25: return true; // Christmas
    case mo === 12 && weekday === 1 && dd >= 24 && dd <= 26: return true; // …observed
    default: return false;
  }
}

/**
 * OPEN / CLOSED of the underlying market (spec §C4). Perps trade 24/7 — the
 * dashboard shows that next to the underlying status.
 *  - us-equity: 09:30–16:00 New York, Mon–Fri, excluding market holidays;
 *  - futures (metals/energy): near-24/7 on weekdays, closed over the weekend;
 *  - 24/7: crypto.
 */
export function sessionStatus(a, at = Date.now()) {
  const kind = a.cls === "CRYPTO" ? "24/7" : a.cls === "METAL" || a.cls === "ENERGY" ? "futures" : "us-equity";
  if (kind === "24/7") return { kind, open: true, label: "24/7" };
  const wd = dayIn(at, NY);
  const { hh, mm, mo, dd, yy } = partsIn(at, NY);
  const mins = hh * 60 + mm;
  if (kind === "futures") {
    // Sun 18:00 → Fri 17:00 NY (single break over the weekend), approximate on purpose
    const open = wd === 0 ? mins >= 18 * 60 : wd >= 1 && wd <= 4 ? true : wd === 5 ? mins < 17 * 60 : false;
    return { kind, open, label: open ? "OPEN" : "CLOSED" };
  }
  if (wd === 0 || wd === 6 || usHoliday(yy, mo, dd, wd)) return { kind, open: false, label: "CLOSED" };
  const open = mins >= 9 * 60 + 30 && mins < 16 * 60;
  return { kind, open, label: open ? "OPEN" : "CLOSED" };
}

// ---------------------------------------------------------------- live listing check

let verifiedAt = 0;
const alive = new Map(); // id -> { binance: bool, bybit: bool }

async function jget(url, ms = 12000) {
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

/**
 * Cross-check the whitelist against the exchanges (daily): Binance futures
 * `underlyingType` tells equity/commodity/index apart from plain coins; Bybit has
 * no such field → a missing instrument there is simply flagged unavailable.
 * Failures keep the previous verdict — a flaky exchange must not empty the UI.
 */
export async function verifyListings(log = () => {}) {
  const now = Date.now();
  if (now - verifiedAt < 24 * 3600_000 && alive.size) return alive;
  const prev = new Map(alive);
  const next = new Map();
  try {
    const j = await jget("https://fapi.binance.com/fapi/v1/exchangeInfo");
    const by = new Map(j.symbols.map((s) => [s.symbol, s]));
    for (const a of ASSETS) {
      const fapi = by.get(a.bnc);
      const binance = a.cls === "CRYPTO"
        ? await bncSpotAlive(a.bnc) // crypto streams from spot
        : !!fapi && fapi.status === "TRADING" && ["EQUITY", "COMMODITY", "INDEX"].includes(fapi.underlyingType);
      next.set(a.id, { binance, fapiUnderlying: fapi?.underlyingType ?? null });
    }
  } catch (e) {
    log(`[universe] binance exchangeInfo: ${e.message}`);
  }
  try {
    const j = await jget("https://api.bybit.com/v5/market/instruments-info?category=linear&limit=1000");
    const set = new Set(j.result.list.filter((x) => x.status === "Trading").map((x) => x.symbol));
    const spotJ = await jget("https://api.bybit.com/v5/market/tickers?category=spot");
    const spotSet = new Set(spotJ.result.list.map((x) => x.symbol));
    for (const a of ASSETS) {
      const cur = next.get(a.id) || { binance: true };
      cur.bybit = a.cls === "CRYPTO" ? spotSet.has(a.bb) : set.has(a.bb);
      next.set(a.id, cur);
    }
  } catch (e) {
    log(`[universe] bybit instruments: ${e.message}`);
  }
  if (next.size) {
    for (const [k, v] of prev) if (!next.has(k)) next.set(k, v);
    alive.clear();
    for (const [k, v] of next) alive.set(k, v);
    verifiedAt = now;
  }
  return alive;
}
const spotCache = new Map();
async function bncSpotAlive(pair) {
  if (spotCache.has(pair)) return spotCache.get(pair);
  try {
    const j = await jget(`https://api.binance.com/api/v3/exchangeInfo?symbols=["${pair}"]`);
    const list = Array.isArray(j.symbols) ? j.symbols : [];
    const ok = list.some((s) => s.symbol === pair && s.status === "TRADING");
    spotCache.set(pair, ok);
    return ok;
  } catch {
    return true; // unknown → keep visible, live feeds will show the truth
  }
}

/** Ids actually tradeable right now (either exchange alive) — the UI whitelist. */
export function tradableIds() {
  if (!alive.size) return ASSETS.map((a) => a.id);
  return ASSETS.filter((a) => {
    const v = alive.get(a.id);
    if (!v) return true;
    return v.binance || v.bybit;
  }).map((a) => a.id);
}

/** Capability + session payload for the client (§C4). */
export function assetPayload() {
  return ASSETS.map((a) => {
    const v = alive.get(a.id) || {};
    return {
      id: a.id,
      cls: a.cls,
      name: a.name,
      caps: caps(a),
      session: sessionStatus(a),
      venue: { binance: v.binance !== false, bybit: v.bybit !== false },
    };
  });
}
