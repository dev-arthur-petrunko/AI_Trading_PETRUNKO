// i18n — two interface languages: uk (default) / en.
// Exact key parity between languages is enforced by types: Record<Lang, Dict>.
// Data (prices, probabilities) is never translated — only static UI labels.

export type Lang = "uk" | "en";

export const LANGS: { id: Lang; label: string }[] = [
  { id: "uk", label: "UA" },
  { id: "en", label: "EN" },
];

type Val = string | ((...args: any[]) => string);
type RecVal = { [k: string]: string };
/** Dictionary keys: the value is a record of strings, not a translatable string. */
type RecKeys = "mk.col" | "an.col";
/** Public type of all translatable keys (excluding record keys). */
export type TKey = Exclude<keyof Dict, RecKeys>;
type Dict = {
  // --- topbar / chrome ---
  "nav.dash": string;
  "nav.markets": string;
  "nav.forecast": string;
  "nav.history": string;
  "nav.analogs": string;
  "nav.backtest": string;
  "nav.ai": string;
  "nav.about": string;
  "src.auto": string;
  "live": string;
  "sync": string;
  "eco": string;
  "brand.sub": string;
  "disclaimer": string;
  "intro": string;
  "ui.wsConnected": string;
  "ui.wsReconnect": string;
  "ui.latency": string;
  "ui.ms": string;
  "ui.langAria": string;
  "ui.srcAria": string;
  "ui.auto": string;
  "ui.alive": string;
  "ui.down": string;
  "ui.rank": string;
  "ui.ecoTitle": string;
  "ui.liveHint": string;
  "ui.pairSelect": string;
  "sc.eventsAria": string;
  // --- panels ---
  "p.candles": string;
  "p.book": string;
  "p.fng": string;
  "p.sphere": string;
  "p.feed": string;
  "p.timeline": string;
  "p.fan": string;
  "p.tape": string;
  // --- feed / tape ---
  "price.src": string;
  "feed.empty": string;
  "feed.buy": string;
  "feed.sell": string;
  "feed.wall": string;
  "tape.time": string;
  "tape.price": string;
  "tape.qty": string;
  "tape.usd": string;
  "tape.side": string;
  "tape.buy": string;
  "tape.sell": string;
  "tape.empty": string;
  // --- sphere / agents ---
  "sph.up": string;
  "sph.down": string;
  "sph.flat": string;
  "sph.loading": string;
  "sph.recv": string;
  "sph.coreToAi": string;
  "sph.through": string;
  "agents.bull": string;
  "agents.bear": string;
  "ag.analog": string;
  "ag.imbalance": string;
  "ag.median7": string;
  "ag.core": string;
  "ag.risk": string;
  "ag.fundingImb": string;
  "ag.analyzing": string;
  "ag.crowd": string;
  "ag.split": string;
  "ag.d7": string;
  // --- markets ---
  "mk.tv": string;
  "mk.own": Val;
  "mk.table": string;
  "mk.col": { [k: string]: string };
  // --- forecast ---
  "fc.title": Val;
  "fc.why": string;
  "fc.ai": string;
  "fc.hor": string;
  "fc.dist": string;
  "fc.risk": string;
  "fc.fanTitle": string;
  "fc.h24": string;
  "fc.h24s": string;
  "fc.d7": string;
  "fc.d7s": string;
  "fc.d30": string;
  "fc.d30s": string;
  "fc.ensemble": string;
  "fc.horizon": string;
  "fc.analogs": string;
  "fc.upCount": string;
  "fc.conf": string;
  "fc.noEdge": string;
  "fc.total": string;
  "fc.microNote": string;
  "fc.risk1": string;
  "fc.risk2": string;
  "fc.risk3": string;
  "fc.risk4": string;
  "fc.risk5": string;
  "fc.daysShort": string;
  "fc.median7": string;
  "fc.spread": string;
  "fc.topSim": string;
  "fc.weight": string;
  "fc.vote": string;
  "fc.medianCol": string;
  "fc.cAnalogs": string;
  "fc.cTech": string;
  "fc.cMicro": string;
  "fc.cRegime": string;
  "fc.btNote": string;
  "fc.distNote": string;
  "fc.fanWhere": string;
  "fc.fanWait": string;
  "fc.dirUp": string;
  "fc.dirFlat": string;
  "fc.dirDown": string;
  // --- analogs / timeline ---
  "an.timeline": string;
  "an.list": Val;
  "an.how": string;
  "an.howText": string;
  "an.empty": string;
  "an.col": { [k: string]: string };
  "tl.sim": string;
  "tl.overlay": string;
  "tl.then": string;
  "tl.now": string;
  "tl.next": string;
  "tl.d7": string;
  "tl.window": string;
  "tl.n": string;
  "tl.bestSim": string;
  "tl.up7": string;
  "tl.median": string;
  // --- history ---
  "hs.title": Val;
  "hs.stats": string;
  "hs.note": string;
  "hs.rows": string;
  "hs.from": string;
  "hs.to": string;
  "hs.tf": string;
  "hs.vol": string;
  "hs.deep": string;
  "hs.m1h": string;
  "hs.m1d": string;
  "hs.mAll": string;
  // --- backtest ---
  "bt.title": Val;
  "bt.wait": string;
  "bt.calib": string;
  "bt.intervals": string;
  "bt.curve": string;
  "bt.kpi1": string;
  "bt.kpi1s": string;
  "bt.kpi2": string;
  "bt.kpi2s": string;
  "bt.kpi3": string;
  "bt.kpi3s": string;
  "bt.kpi4": string;
  "bt.kpi4sub": string;
  "bt.disc": string;
  "bt.eqStrategy": string;
  "bt.eqHold": string;
  "bt.calHint": string;
  "bt.all": string;
  "bt.confOnly": string;
  "bt.base": string;
  "bt.coverage": string;
  "bt.vsBase": string;
  "bt.multiTitle": string;
  "bt.months": string;
  "bt.explainBase": string;
  "bt.explainConf": string;
  "bt.explainHorizon": string;
  "bt.monthsHint": string;
  "bt.multiHint": string;
  "bt.pred": string;
  "bt.real": string;
  "bt.noBuckets": string;
  "bt.noData": string;
  "bt.pp": string;
  "bt.days": string;
  // --- AI view ---
  "ai.h1": string;
  "ai.h2": string;
  "ai.hourly": string;
  "ai.fullDays": string;
  "ai.monthly": string;
  "ai.symbols": string;
  "ai.next": string;
  "ai.daysIn": string;
  "ai.period": string;
  "ai.note": string;
  "ai.notConnected": string;
  "ai.howToConnect": string;
  "ai.promptRef": string;
  "ai.material": string;
  "ai.hourlyPts": string;
  "ai.days": string;
  "ai.monthsN": string;
  "ai.curveTitle": string;
  "ai.curveNote": string;
  "ai.curveEmpty": string;
  "ai.dailyTitle": string;
  "ai.monthlyTitle": string;
  "ai.colDay": string;
  "ai.colN": string;
  "ai.colPup": string;
  "ai.colConf": string;
  "ai.colPrice": string;
  "ai.colHit": string;
  "ai.colMonth": string;
  "ai.colDays": string;
  "ai.emptyWait": string;
  "ai.nextSnapshot": string;
  // --- about ---
  "ab.title": string;
  "ab.what": string;
  "ab.whatText": string;
  "ab.how": string;
  "ab.howList": string;
  "ab.rules": string;
  "ab.rulesList": string;
  "ab.sources": string;
  "ab.sourcesList": string;
  "ab.arch": string;
  "ab.archText": string;
  "ab.status": string;
  "ab.activeSrc": string;
  "ab.heavy": string;
  // --- common ---
  "common.loading": string;
  "common.update": string;
  "common.median": string;
  "common.core50": string;
  "common.range90": string;
  "common.threatUp": string;
  "common.threatDn": string;
  "common.computing": string;
  // --- metrics / core chip ---
  "m.prob": string;
  "m.conf": string;
  "m.vol": string;
  "m.funding": string;
  "mc.core": string;
  // --- HERO / sections / satellite cards ---
  "hero.more": string;
  "sc.market": string;
  "sc.events": string;
  "sat.fan": string;
  "sat.risk": string;
  "sat.top3": string;
  "sat.hit": string;
  "sat.feed": string;
  "sat.hitSub": string;
  "sat.vsBase": string;
  "sat.imbalance": string;
  // --- small widgets ---
  "fng.range": string;
  "fng.d24": string;
  "fng.d7": string;
  "fng.range7": string;
  "ob.imbalance": string;
  "ob.spread": string;
  "ob.depth": string;
  "ob.loading": string;
  "lc.candles": string;
  // --- risk rows ---
  "rk.skew": string;
  "rk.normal": string;
  "rk.oiIn": string;
  "rk.calm": string;
  "rk.bidWall": string;
  "rk.askPressure": string;
  "rk.balanced": string;
  "rk.momentum": string;
  "rk.fearBottom": string;
  "rk.greedCaution": string;
  "rk.neutral": string;
  // --- multi-asset (spec v3 §C) ---
  "cat.star": string;
  "cat.CRYPTO": string;
  "cat.EQUITY": string;
  "cat.METAL": string;
  "cat.ENERGY": string;
  "cat.INDEX": string;
  "asset.session.open": string;
  "asset.session.closed": string;
  "asset.perpTag": string;
  "asset.noData": string;
  "search.placeholder": string;
  "search.empty": string;
  "search.hint": string;
  "fav.title": string;
  "disclaimer.tradfi": string;
  "vix.title": string;
  "vix.range": string;
  "vix.d24": string;
  "vix.d7": string;
  "vix.range7": string;
  "vix.note": string;
  "fc.days21": string;
  "fc.days5": string;
  "fc.tradeDays": string;
  "bt.tradfi": string;
};

type Vars = Record<string, string | number>;
const fmt = (s: string, v?: Vars) =>
  v ? s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? `{${k}}`)) : s;

const en: Dict = {
  "nav.dash": "Dashboard", "nav.markets": "Markets", "nav.forecast": "Forecasts", "nav.history": "History",
  "nav.analogs": "Analogs", "nav.backtest": "Backtest", "nav.ai": "AI", "nav.about": "About",
  "src.auto": "AUTO", "live": "LIVE", "sync": "SYNC", "eco": "ECO MODE",
  "brand.sub": "Real-time market intelligence · BTC · ETH · SOL · BNB · XRP · DOGE · ADA · AVAX",
  "disclaimer": "Educational project. Not investment advice. Cryptocurrency trading carries a high risk of losing funds.",
  "intro": "NEURAL CORE BOOTING · LOADING MARKET STRUCTURE",
  "ui.wsConnected": "WebSocket connected", "ui.wsReconnect": "reconnecting…",
  "ui.latency": "latency client ↔ server", "ui.ms": "{n} ms",
  "ui.langAria": "Language", "ui.srcAria": "Data source", "ui.auto": "Auto-failover",
  "ui.alive": "● available", "ui.down": "● unavailable",
  "ui.rank": "#{n} by market cap",
  "ui.ecoTitle": "Simplified animation (also enabled automatically with prefers-reduced-motion)",
  "ui.liveHint": "Live feed connected (WebSocket)",
  "ui.pairSelect": "Select pair",
  "sc.eventsAria": "To the events section",

  "p.candles": "LIVE CANDLES", "p.book": "ORDER BOOK DEPTH",
  "p.fng": "FEAR & GREED + MOOD", "p.sphere": "NEURAL SPHERE · historical analogs",
  "p.feed": "LIVE FEED", "p.timeline": "ANALOG TIMELINE", "p.fan": "FORECAST FAN", "p.tape": "EXECUTION TAPE",

  "price.src": "source",
  "feed.empty": "waiting for market events…", "feed.buy": "buy", "feed.sell": "sell", "feed.wall": "wall",
  "tape.time": "TIME", "tape.price": "PRICE", "tape.qty": "QTY", "tape.usd": "USD", "tape.side": "SIDE",
  "tape.buy": "BUY ▲", "tape.sell": "SELL ▼", "tape.empty": "waiting for trades…",

  "sph.up": "UP", "sph.down": "DOWN", "sph.flat": "FLAT", "sph.loading": "searching historical analogs…",
  "sph.recv": "RECV", "sph.coreToAi": "core → AI Metrics",
  "sph.through": "in {n} days:",
  "agents.bull": "BULL AGENTS", "agents.bear": "BEAR AGENTS",
  "ag.analog": "analog", "ag.imbalance": "imbalance {v} {s}", "ag.median7": "median 7d {v}",
  "ag.core": "P↑ {v} → core", "ag.risk": "risk: {e}", "ag.fundingImb": "funding/imbalance",
  "ag.analyzing": "analyzing…", "ag.crowd": "CROWD · F&G", "ag.split": "bulls vs bears", "ag.d7": "Δ7d",

  "mk.tv": "TradingView · Advanced Chart (official widget)",
  "mk.own": (f: string) => `${f} · LIVE`,
  "mk.table": "Market table · top by market cap",
  "mk.col": { n: "#", sym: "COIN", price: "PRICE", chg: "24H", high: "HIGH", low: "LOW", vol: "VOLUME", src: "SOURCE" },

  "fc.title": (f: string) => `Forecast ${f} · ensemble`,
  "fc.why": "Why this forecast · ensemble weights",
  "fc.ai": "AI engine · model verdict",
  "fc.hor": "Expected moves by horizon",
  "fc.dist": "Outcome distribution · 50 analogs",
  "fc.risk": "Risk factors · live",
  "fc.fanTitle": "Forecast fan · where the analogs spread",
  "fc.h24": "24 hours", "fc.h24s": "24H",
  "fc.d7": "7 days", "fc.d7s": "7D",
  "fc.d30": "30 days", "fc.d30s": "30D",
  "fc.ensemble": "HORIZON", "fc.horizon": "horizon", "fc.analogs": "analogs", "fc.upCount": "upside",
  "fc.conf": "confidence", "fc.noEdge": "· NO CLEAR EDGE",
  "fc.total": "Total: weighted blend",
  "fc.microNote": "Microstructure is live; its weight is honestly re-allocated in the backtest.",
  "fc.risk1": "Funding rate", "fc.risk2": "ΔOI (24h)", "fc.risk3": "Order book imbalance",
  "fc.risk4": "24h change", "fc.risk5": "Fear & Greed",
  "fc.daysShort": "d.", "fc.median7": "median 7d", "fc.spread": "spread", "fc.topSim": "top similarity",
  "fc.weight": "weight", "fc.vote": "vote", "fc.medianCol": "MEDIAN",
  "fc.cAnalogs": "Analogs (top-50, DTW + correlation)",
  "fc.cTech": "Technicals: RSI / MACD / Bollinger / EMA",
  "fc.cMicro": "Microstructure: book / funding / OI",
  "fc.cRegime": "Market regime: volatility + trend",
  "fc.btNote": "Backtest (horizon {h} d., 2 years): accuracy {a}% vs “always up” {b}%.",
  "fc.distNote": "X axis: outcome over {n} days, % · height: share of analogs · amber = zero (fell on the left, rose on the right)",
  "fc.fanWhere": "Where {n} analogs spread over {h}",
  "fc.fanWait": "computing the fan…",
  "fc.dirUp": "up", "fc.dirFlat": "flat", "fc.dirDown": "down",

  "an.timeline": "Analog timeline by month (click to overlay)",
  "an.list": (f: string, w: number | string) => `Top analogs ${f} · window ${w} candles`,
  "an.how": "How it works",
  "an.howText": "1. A window of candles → log-returns (shape of the curve, not dollars). 2. Whole-history search: cosine/Pearson → DTW refinement. 3. Top-50 without overlap with the current window: returns at 24h/7d/30d. 4. P(up) — weighted share of rallies (weight = similarity³). 5. Blended with technicals, microstructure and market regime.",
  "an.empty": "analogs not computed yet…",
  "an.col": { period: "PERIOD", sim: "SIMILARITY", d1: "AFTER 24H", d7: "7D", d30: "30D" },
  "tl.sim": "similarity", "tl.overlay": "OVERLAY:",
  "tl.then": "then (solid)", "tl.now": "NOW", "tl.next": "what came next",
  "tl.d7": "in 7d", "tl.window": "window {n} candles",
  "tl.n": "analogs", "tl.bestSim": "best match", "tl.up7": "up in 7d", "tl.median": "median 7d",

  "hs.title": (f: string, note: string) => `History ${f} · ${note}`,
  "hs.stats": "History statistics",
  "hs.note": "Source: Binance / Bybit REST (paginated). Fallback — CoinGecko (daily candles, no key). TradingView data is not used.",
  "hs.rows": "Candles", "hs.from": "Start", "hs.to": "End", "hs.tf": "Timeframe", "hs.vol": "Total volume",
  "hs.deep": "full span (exchange + CoinGecko)",
  "hs.m1h": "1H", "hs.m1d": "1D", "hs.mAll": "ALL",

  "bt.title": (f: string) => `Backtest ${f} · walk-forward, last 2 years`,
  "bt.wait": "Computing (worker thread)…",
  "bt.calib": "CALIBRATION: predicted → realized",
  "bt.intervals": "CONFIDENCE INTERVALS OF THE FORECAST",
  "bt.curve": "CURVES: strategy vs buy & hold",
  "bt.kpi1": "ACCURACY (all signals)", "bt.kpi1s": "signals",
  "bt.kpi2": "“ALWAYS UP” (baseline)", "bt.kpi2s": "share of up periods",
  "bt.kpi3": "CONFIDENT ONLY", "bt.kpi3s": "threshold 15%, coverage",
  "bt.kpi4": "HORIZON", "bt.kpi4sub": "{tf} · window {w} · threshold {p}%",
  "bt.disc": "This is a retrospective check, not a guarantee of the future: past accuracy does not promise future accuracy. Educational project, not investment advice.",
  "bt.eqStrategy": "signal strategy (no fees):",
  "bt.eqHold": "buy and hold:",
  "bt.calHint": "signal confidence (0.5–0.95), green = hit, red = miss",
  "bt.all": "all", "bt.confOnly": "confident only", "bt.base": "always up",
  "bt.coverage": "coverage", "bt.vsBase": "vs base",
  "bt.multiTitle": "COMPARISON: accuracy across all coins",
  "bt.months": "ACCURACY BY MONTHS",
  "bt.explainBase": "honest benchmark: share of up periods with no model at all",
  "bt.explainConf": "weak signals are dropped, only P↑/P↓ ≥ 15 pp are taken",
  "bt.explainHorizon": "days until the outcome is checked; window — candles known at forecast time",
  "bt.monthsHint": "column = month, line = always-up baseline; green beats the baseline",
  "bt.multiHint": "sorted by edge over the baseline; current coin is highlighted",
  "bt.pred": "pred", "bt.real": "actual", "bt.noBuckets": "no buckets", "bt.noData": "no data",
  "bt.pp": "pp", "bt.days": "d",

  "ai.h1": "AI ACCUMULATOR · hourly analysis, layer by layer",
  "ai.h2": "AI engine",
  "ai.hourly": "HOURLY SNAPSHOTS", "ai.fullDays": "FULL DAYS", "ai.monthly": "MONTHS",
  "ai.symbols": "COINS", "ai.next": "next", "ai.daysIn": "days in DB", "ai.period": "period",
  "ai.note": "Every hour a snapshot is taken (forecast + metrics + backtest) → daily summary → monthly summary. The longer it runs — the deeper the material for the AI. Details: docs/AI_DATA.md",
  "ai.notConnected": "AI CODE NOT CONNECTED",
  "ai.howToConnect": "Drop your code here:",
  "ai.promptRef": "Prompt and field spec: docs/AI_DATA.md.",
  "ai.material": "Material for analysis already accumulating:",
  "ai.hourlyPts": "hourly", "ai.days": "days", "ai.monthsN": "months",
  "ai.curveTitle": "HOURLY CURVE · probability of up",
  "ai.curveNote": "share of hours with P↑ ≥ 50% · last snapshot · refreshed hourly",
  "ai.curveEmpty": "waiting for hourly snapshots…",
  "ai.dailyTitle": "DAILY SUMMARIES", "ai.monthlyTitle": "MONTHLY SUMMARIES",
  "ai.colDay": "DAY", "ai.colN": "N", "ai.colPup": "P↑", "ai.colConf": "CONF",
  "ai.colPrice": "PRICE", "ai.colHit": "HIT", "ai.colMonth": "MONTH", "ai.colDays": "DAYS",
  "ai.emptyWait": "waiting…",
  "ai.nextSnapshot": "Next hourly snapshot:",

  "ab.title": "AI Trading Petrunko · about the project",
  "ab.what": "What this is",
  "ab.whatText": `An educational dashboard “console”: it shows <b>with what probability</b> the price will go up or down, and <b>why</b> — by finding similar moments in market history. It is not a “future predictor”, but a probability calculator on public data.`,
  "ab.how": "How the “brain” computes",
  "ab.howList": `<li>A window of recent candles is normalized to log-returns (the shape of the curve, not dollars).</li><li>Similar stretches are searched across the whole history: cosine / Pearson correlation → DTW refinement.</li><li>Top-50 analogs: what happened after each? The “up/down/flat” shares are weighted by similarity³.</li><li>Ensemble: analogs 50% + technicals (RSI/MACD/Bollinger) 20% + microstructure 20% + market regime 10%.</li><li>Honest check: a walk-forward backtest over the last 2 years — accuracy and calibration on screen.</li>`,
  "ab.rules": "Honesty rules",
  "ab.rulesList": `<li>A forecast is a probability, not a guarantee. Nobody knows the future.</li><li>We show historical accuracy and calibration, including when the model was wrong.</li><li>When the analogs disagree the signal is dim and labelled <b>NO CLEAR EDGE</b>.</li><li>The text output is assembled by a template from computed numbers only — nothing is invented.</li>`,
  "ab.sources": "Data sources (public only, no keys)",
  "ab.sourcesList": `<li><b>Binance</b>: WebSocket (kline/trade/depth) + REST /api/v3/klines — real-time numbers.</li><li><b>Bybit</b>: API v5 (kline, publicTrade, orderbook) + funding rate / open interest — microstructure.</li><li><b>CoinGecko</b>: deep-history reserve and coin market-cap ranking.</li><li><b>TradingView</b>: only the official Advanced Chart widget and Lightweight Charts for graphs. Parsing TradingView data is against their rules and is not used here.</li><li>Fear & Greed: alternative.me (public API).</li>`,
  "ab.arch": "Architecture",
  "ab.archText": `The browser never talks to the exchanges directly: a proxy server (Node.js) caches candles in SQLite, keeps WebSocket connectors with Binance ↔ Bybit failover, while the heavy analog search and backtest run in <b>worker threads</b> so the UI holds 60 FPS.`,
  "ab.status": "Current connection status",
  "ab.activeSrc": "active source",
  "ab.heavy": "Animations heavy?",

  "common.loading": "loading…", "common.update": "updated",
  "common.median": "median", "common.core50": "50% core",
  "common.range90": "90% range", "common.threatUp": "thread · analog rose",
  "common.threatDn": "fell", "common.computing": "computing…",

  "m.prob": "PROBABILITY OF UP", "m.conf": "MODEL CONFIDENCE", "m.vol": "VOLATILITY (30d)",
  "m.funding": "FUNDING RATE",
  "mc.core": "◄ FROM CORE:",

  "hero.more": "more analysis ↓",
  "sc.market": "MARKET", "sc.events": "EVENTS · TAPE",
  "sat.fan": "FORECAST FAN 7D", "sat.risk": "RISK FACTORS",
  "sat.top3": "TOP-3 ANALOGS", "sat.hit": "BACKTEST HIT-RATE", "sat.feed": "LIVE FEED",
  "sat.hitSub": "2 years · walk-forward",
  "sat.vsBase": "vs “always up”", "sat.imbalance": "imbalance",

  "fng.range": "fear ↔ greed",
  "fng.d24": "Δ24h", "fng.d7": "Δ7d", "fng.range7": "7d min–max",
  "ob.imbalance": "imbalance", "ob.spread": "spread", "ob.depth": "depth", "ob.loading": "loading the book…",
  "lc.candles": "candles",

  "rk.skew": "position skew", "rk.normal": "normal", "rk.oiIn": "money entering", "rk.calm": "calm",
  "rk.bidWall": "bid wall", "rk.askPressure": "seller pressure", "rk.balanced": "balanced",
  "rk.momentum": "daily momentum", "rk.fearBottom": "fear — possible bottom",
  "rk.greedCaution": "greed — caution", "rk.neutral": "neutral",

  "cat.star": "★ FAVOURITES", "cat.CRYPTO": "CRYPTO", "cat.EQUITY": "STOCKS",
  "cat.METAL": "METALS", "cat.ENERGY": "ENERGY", "cat.INDEX": "INDEX / ETF",
  "asset.session.open": "OPEN", "asset.session.closed": "CLOSED",
  "asset.perpTag": "PERP 24/7 · underlying market {s}",
  "asset.noData": "No market data for this asset yet — the first candles are downloading.",
  "search.placeholder": "search asset… (nvd → NVDA)", "search.empty": "nothing found",
  "search.hint": "↑↓ move · Enter select · Esc close",
  "fav.title": "Add to favourites",
  "disclaimer.tradfi": "The contract price differs from the underlying asset; outside the underlying market's hours the price is formed by the exchange itself.",
  "vix.title": "VIX · FEAR INDEX + MOOD", "vix.range": "fear ↔ greed",
  "vix.d24": "Δ24h", "vix.d7": "Δ7d", "vix.range7": "30d min–max",
  "vix.note": "VIX (CBOE volatility index) instead of Fear & Greed — the crypto index does not cover stocks.",
  "fc.days21": "21 trading days", "fc.days5": "5 trading days", "fc.tradeDays": "trading days",
  "bt.tradfi": "Warning: stock outcomes are often driven by earnings and news that the chart shape cannot see. Gap days (weekends/holidays) are not model errors.",
};

const uk: Dict = {
  "nav.dash": "Панель", "nav.markets": "Ринки", "nav.forecast": "Прогнози", "nav.history": "Історія",
  "nav.analogs": "Аналоги", "nav.backtest": "Бектест", "nav.ai": "AI", "nav.about": "Про проєкт",
  "src.auto": "АВТО", "live": "LIVE", "sync": "SYNC", "eco": "ЕКО-РЕЖИМ",
  "brand.sub": "Real-time market intelligence · BTC · ETH · SOL · BNB · XRP · DOGE · ADA · AVAX",
  "disclaimer": "Освітній проєкт. Не є інвестиційною рекомендацією. Торгівля криптовалютою пов’язана з високим ризиком втрати коштів.",
  "intro": "НЕЙРО-ЯДРО ЗАПУСКАЄТЬСЯ · ЗАВАНТАЖЕННЯ СТРУКТУРИ РИНКУ",
  "ui.wsConnected": "WebSocket підключено", "ui.wsReconnect": "перепідключення…",
  "ui.latency": "затримка клієнт ↔ сервер", "ui.ms": "{n} мс",
  "ui.langAria": "Мова", "ui.srcAria": "Джерело даних", "ui.auto": "Автоперемикання",
  "ui.alive": "● доступний", "ui.down": "● недоступний",
  "ui.rank": "№{n} за капіталізацією",
  "ui.ecoTitle": "Спрощена анімація (також вмикається автоматично при prefers-reduced-motion)",
  "ui.liveHint": "Живий потік підключено (WebSocket)",
  "ui.pairSelect": "Вибір пари",
  "sc.eventsAria": "До розділу «Події»",

  "p.candles": "LIVE-СВІЧІ", "p.book": "СТАКАН ЗАЯВОК",
  "p.fng": "СТРАХ & ЖАДНІСТЬ + НАТРІП", "p.sphere": "НЕЙРОСФЕРА · історичні аналоги",
  "p.feed": "ЖИВА СТРІЧКА", "p.timeline": "ШКАЛА АНАЛОГІВ", "p.fan": "ВІЯЛО ПРОГНОЗУ", "p.tape": "СТРІЧКА УГОД",

  "price.src": "джерело",
  "feed.empty": "очікування подій ринку…", "feed.buy": "купівля", "feed.sell": "продаж", "feed.wall": "стінка",
  "tape.time": "ЧАС", "tape.price": "ЦІНА", "tape.qty": "ОБІГ", "tape.usd": "USD", "tape.side": "СТОРІНА",
  "tape.buy": "BUY ▲", "tape.sell": "SELL ▼", "tape.empty": "очікування угод…",

  "sph.up": "ВГОРУ", "sph.down": "ВНИЗ", "sph.flat": "РІВНО", "sph.loading": "пошук історичних аналогів…",
  "sph.recv": "ПРИЙОМ", "sph.coreToAi": "ядро → AI Metrics",
  "sph.through": "через {n} дн:",
  "agents.bull": "BULL-АГЕНТИ", "agents.bear": "BEAR-АГЕНТИ",
  "ag.analog": "аналог", "ag.imbalance": "дисбаланс {v} {s}", "ag.median7": "медіана 7д {v}",
  "ag.core": "P↑ {v} → ядро", "ag.risk": "ризик: {e}", "ag.fundingImb": "funding/дисбаланс",
  "ag.analyzing": "аналіз…", "ag.crowd": "НАТРІП · F&G", "ag.split": "бики проти ведмедів", "ag.d7": "Δ7д",

  "mk.tv": "TradingView · Advanced Chart (офіційний віджет)",
  "mk.own": (f: string) => `${f} · LIVE`,
  "mk.table": "Ринкова таблиця · топ за капіталізацією",
  "mk.col": { n: "#", sym: "МОНЕТА", price: "ЦІНА", chg: "24Г", high: "МАКС", low: "МІН", vol: "ОБІГ", src: "ДЖЕРЕЛО" },

  "fc.title": (f: string) => `Прогноз ${f} · ансамбль`,
  "fc.why": "Чому такий прогноз · ваги ансамблю",
  "fc.ai": "AI engine · вердикт моделі",
  "fc.hor": "Очікувані рухи за горизонтами",
  "fc.dist": "Розподіл наслідків · 50 аналогів",
  "fc.risk": "Фактори ризику · live",
  "fc.fanTitle": "Віяло прогнозу · куди розлітаються аналоги",
  "fc.h24": "24 години", "fc.h24s": "24Г",
  "fc.d7": "7 днів", "fc.d7s": "7Д",
  "fc.d30": "30 днів", "fc.d30s": "30Д",
  "fc.ensemble": "ГОРИЗОНТ", "fc.horizon": "горизонт", "fc.analogs": "аналогів", "fc.upCount": "угору",
  "fc.conf": "впевненість", "fc.noEdge": "· НЕМАЄ ЯВНОЇ ПЕРЕВАГИ",
  "fc.total": "Разом: зважена суміш",
  "fc.microNote": "Мікроструктура — live; її вагу в бектесті чесно перерозподілено.",
  "fc.risk1": "Ставка фінансування", "fc.risk2": "ΔOI (24г)", "fc.risk3": "Дисбаланс стакану",
  "fc.risk4": "Зміна 24г", "fc.risk5": "Страх & Жадність",
  "fc.daysShort": "дн.", "fc.median7": "медіана 7д", "fc.spread": "спред", "fc.topSim": "схожість топ",
  "fc.weight": "вага", "fc.vote": "голос", "fc.medianCol": "МЕДІАНА",
  "fc.cAnalogs": "Аналоги (топ-50, DTW + кореляція)",
  "fc.cTech": "Техніка: RSI / MACD / Bollinger / EMA",
  "fc.cMicro": "Мікроструктура: стакан / funding / OI",
  "fc.cRegime": "Режим ринку: волатильність + тренд",
  "fc.btNote": "Бектест (горизонт {h} д., 2 роки): точність {a}% vs «завжди вгору» {b}%.",
  "fc.distNote": "вісь X: результат за {n} дн, % · висота: частка аналогів · бурштинова = нуль (зліва падали, справа росли)",
  "fc.fanWhere": "Куди розлітається {n} аналогів за {h}",
  "fc.fanWait": "розрахунок віяла…",
  "fc.dirUp": "ріст", "fc.dirFlat": "флэт", "fc.dirDown": "падіння",

  "an.timeline": "Шкала аналогів по місяцях (клік — накладання)",
  "an.list": (f: string, w: number | string) => `Топ аналогів ${f} · вікно ${w} свічок`,
  "an.how": "Як це працює",
  "an.howText": "1. Вікно свічок → лог-повернення (форма кривої, не долари). 2. Пошук по всій історії: косинус/Пірсон → уточнення DTW. 3. Топ-50 без перетину з поточним вікном: дохідність 24г/7д/30д. 4. P(up) — зважена частка «угору» (вага = схожість³). 5. Далі — суміш із технікою, мікроструктурою та режимом ринку.",
  "an.empty": "аналоги ще не пораховано…",
  "an.col": { period: "ПЕРІОД", sim: "СХОЖІСТЬ", d1: "ЧЕРЕЗ 24Г", d7: "7Д", d30: "30Д" },
  "tl.sim": "схожість", "tl.overlay": "НАКЛАДАННЯ:",
  "tl.then": "тоді (суцільна)", "tl.now": "ЗАРАЗ", "tl.next": "що було далі",
  "tl.d7": "за 7д", "tl.window": "вікно {n} свічок",
  "tl.n": "аналогів", "tl.bestSim": "краща схожість", "tl.up7": "плюсових 7д", "tl.median": "медіана 7д",

  "hs.title": (f: string, note: string) => `Історія ${f} · ${note}`,
  "hs.stats": "Статистика історії",
  "hs.note": "Джерело: Binance / Bybit REST (пагінація). Резерв — CoinGecko (денні свічки, без ключа). Дані TradingView не використовуються.",
  "hs.rows": "Свічок", "hs.from": "Початок", "hs.to": "Кінець", "hs.tf": "Таймфрейм", "hs.vol": "Сумарний обіг",
  "hs.deep": "повний період (біржа + CoinGecko)",
  "hs.m1h": "1Г", "hs.m1d": "1Д", "hs.mAll": "ВСЯ",

  "bt.title": (f: string) => `Бектест ${f} · walk-forward, останні 2 роки`,
  "bt.wait": "Розрахунок виконується (worker thread)…",
  "bt.calib": "КАЛІБРУВАННЯ: обіцяно → справдилось",
  "bt.intervals": "ДОВІРЧІ ІНТЕРВАЛИ ПРОГНОЗУ",
  "bt.curve": "КРИВІ: стратегія vs купівля й тримання",
  "bt.kpi1": "ТОЧНІСТЬ (усі сигнали)", "bt.kpi1s": "сигналів",
  "bt.kpi2": "«ЗАВЖДИ ВГОРУ» (база)", "bt.kpi2s": "частка росту в історії",
  "bt.kpi3": "ЛИШЕ ВПЕВНЕНІ", "bt.kpi3s": "поріг 15%, покриття",
  "bt.kpi4": "ГОРИЗОНТ", "bt.kpi4sub": "{tf} · вікно {w} · поріг {p}%",
  "bt.disc": "Це ретроспективна перевірка, а не гарантія майбутнього: точність на минулому не обіцяє точність на майбутньому. Проєкт освітній, не є інвестиційною рекомендацією.",
  "bt.eqStrategy": "стратегія за сигналом (без комісій):",
  "bt.eqHold": "купити й тримати:",
  "bt.calHint": "впевненість сигналу (0.5–0.95), зелений = справдився, червоний = ні",
  "bt.all": "по всіх", "bt.confOnly": "лише впевнені", "bt.base": "завжди вгору",
  "bt.coverage": "покриття", "bt.vsBase": "vs база",
  "bt.multiTitle": "ПОРІВНЯННЯ: точність по всіх монетах",
  "bt.months": "ТОЧНІСТЬ ПО МІСЯЦЯХ",
  "bt.explainBase": "чесний орієнтир: частка «вгору» за період без жодної моделі",
  "bt.explainConf": "слабкі сигнали відкидаються, беруться лише P↑/P↓ ≥ 15 п.п.",
  "bt.explainHorizon": "через скільки днів перевіряється результат; вікно — свічок на момент прогнозу",
  "bt.monthsHint": "стовпець = місяць, лінія = база «завжди вгору»; зелений — місяць кращий за базу",
  "bt.multiHint": "відсортовано за перевищенням над базою; поточна монета підсвічена",
  "bt.pred": "прогноз", "bt.real": "факт", "bt.noBuckets": "немає бакетів", "bt.noData": "немає даних",
  "bt.pp": "п.п.", "bt.days": "дн",

  "ai.h1": "AI-НАКОПИЮВАЧ · щогодинний аналіз, шар за шаром",
  "ai.h2": "AI engine",
  "ai.hourly": "ГОДИННИХ ЗНІМКІВ", "ai.fullDays": "ПОВНИХ ДІБ", "ai.monthly": "МІСЯЦІВ",
  "ai.symbols": "МОНЕТ", "ai.next": "наступ.", "ai.daysIn": "діб у базі", "ai.period": "період",
  "ai.note": "Щогодини фіксується знімок (прогноз + метрики + бектест) → добове зведення → місячне. Чим довше працює — тим глибший матеріал для AI. Детально: docs/AI_DATA.md",
  "ai.notConnected": "AI-КОД НЕ ПІДКЛЕНО",
  "ai.howToConnect": "Місце під твій код:",
  "ai.promptRef": "Промт і формат полів: docs/AI_DATA.md.",
  "ai.material": "Матеріал для аналізу вже накопичується:",
  "ai.hourlyPts": "годинних", "ai.days": "діб", "ai.monthsN": "місяців",
  "ai.curveTitle": "ГОДИННА КРИВА · ймовірність росту",
  "ai.curveNote": "частка годин із P↑ ≥ 50% · останній знімок · оновлення щогодини",
  "ai.curveEmpty": "очікування годинних знімків…",
  "ai.dailyTitle": "ДОБОВІ ЗВЕДЕННЯ", "ai.monthlyTitle": "МІСЯЧНІ ЗВЕДЕННЯ",
  "ai.colDay": "ДОБА", "ai.colN": "N", "ai.colPup": "P↑", "ai.colConf": "CONF",
  "ai.colPrice": "ЦІНА", "ai.colHit": "HIT", "ai.colMonth": "МІСЯЦЬ", "ai.colDays": "ДІБ",
  "ai.emptyWait": "очікування…",
  "ai.nextSnapshot": "Наступний годинний знімок:",

  "ab.title": "AI Trading Petrunko · про проєкт",
  "ab.what": "Що це",
  "ab.whatText": `Освітній дашборд-«пульт»: показує, <b>з якою імовірністю</b> ціна піде вгору чи вниз, і <b>чому</b> — через пошук подібних моментів в історії ринку. Це не «передбачач майбутнього», а калькулятор імовірностей на публічних даних.`,
  "ab.how": "Як рахує «мозок»",
  "ab.howList": `<li>Вікно останніх свічок нормалізується в лог-повернення (форма кривої, не долари).</li><li>По всій історії шукаються подібні ділянки: косинус/кореляція Пірсона → уточнення DTW.</li><li>Топ-50 аналогів: що було після кожного? Частки «вгору/вниз/flat» зважені схожістю³.</li><li>Ансамбль: аналоги 50% + техніка (RSI/MACD/Bollinger) 20% + мікроструктура 20% + режим ринку 10%.</li><li>Чесна перевірка: walk-forward бектест за останні 2 роки — точність і калібрування на екрані.</li>`,
  "ab.rules": "Правила чесності",
  "ab.rulesList": `<li>Прогноз — імовірність, а не гарантія. Ніхто не знає майбутнє.</li><li>Показуємо історичну точність і калібрування, включно з випадками, коли модель помилялася.</li><li>За розбіжності аналогів сигнал тьмяний і підписаний <b>NO CLEAR EDGE</b>.</li><li>Текстовий вивід збирається шаблоном лише з розрахованих чисел — нічого не вигадується.</li>`,
  "ab.sources": "Джерела даних (лише публічні, без ключів)",
  "ab.sourcesList": `<li><b>Binance</b>: WebSocket (kline/trade/depth) + REST /api/v3/klines — цифри в реальному часі.</li><li><b>Bybit</b>: API v5 (kline, publicTrade, orderbook) + funding rate / open interest — мікроструктура.</li><li><b>CoinGecko</b>: резерв глибокої історії та ранжування монет за капіталізацією.</li><li><b>TradingView</b>: лише офіційний віджет Advanced Chart і Lightweight Charts для графіків. Парсинг даних TradingView заборонено їхніми правилами і тут не використовується.</li><li>Fear & Greed: alternative.me (публічний API).</li>`,
  "ab.arch": "Архітектура",
  "ab.archText": `Браузер не ходить на біржі напряму: проксі-сервер (Node.js) кешує свічки в SQLite, тримає WebSocket-конектори з автоперемиканням Binance ↔ Bybit, а важкий пошук аналогів і бектест виконуються в <b>worker-потоках</b>, щоб інтерфейс тримав 60 FPS.`,
  "ab.status": "Поточний стан з’єднання",
  "ab.activeSrc": "активне джерело",
  "ab.heavy": "Анімації важкі?",

  "common.loading": "завантаження…", "common.update": "оновлено",
  "common.median": "медіана", "common.core50": "ядро 50%",
  "common.range90": "діапазон 90%", "common.threatUp": "нитка · аналог виріс",
  "common.threatDn": "впав", "common.computing": "розрахунок виконується…",

  "m.prob": "ЙМОВІРНІСТЬ РОСТУ", "m.conf": "ВПЕВНЕНІСТЬ МОДЕЛІ", "m.vol": "ВОЛАТИЛЬНІСТЬ (30д)",
  "m.funding": "FUNDING RATE",
  "mc.core": "◄ ІЗ ЯДРА:",

  "hero.more": "ще аналіз ↓",
  "sc.market": "РИНОК", "sc.events": "ПОДІЇ · СТРІЧКА",
  "sat.fan": "ВІЯЛО ПРОГНОЗУ 7Д", "sat.risk": "ФАКТОРИ РИЗИКУ",
  "sat.top3": "ТОП-3 АНАЛОГІВ", "sat.hit": "HIT-RATE БЕКТЕСТУ", "sat.feed": "ЖИВА СТРІЧКА",
  "sat.hitSub": "2 роки · walk-forward",
  "sat.vsBase": "vs «завжди вгору»", "sat.imbalance": "дисбаланс",

  "fng.range": "страх ↔ жадність",
  "fng.d24": "Δ24г", "fng.d7": "Δ7д", "fng.range7": "мін–макс 7д",
  "ob.imbalance": "дисбаланс", "ob.spread": "спред", "ob.depth": "глибина", "ob.loading": "завантаження стакану…",
  "lc.candles": "свічок",

  "rk.skew": "перекос позицій", "rk.normal": "норма", "rk.oiIn": "гроші входять у ринок", "rk.calm": "спокійно",
  "rk.bidWall": "стінка байєрів", "rk.askPressure": "тиск селлерів", "rk.balanced": "рівновага",
  "rk.momentum": "імпульс доби", "rk.fearBottom": "страх — можливе дно",
  "rk.greedCaution": "жадність — обережно", "rk.neutral": "нейтрально",

  "cat.star": "★ ОБРАНІ", "cat.CRYPTO": "КРИПТО", "cat.EQUITY": "АКЦІЇ",
  "cat.METAL": "МЕТАЛИ", "cat.ENERGY": "ЕНЕРГІЯ", "cat.INDEX": "ІНДЕКСИ / ETF",
  "asset.session.open": "ВІДКРИТО", "asset.session.closed": "ЗАКРИТО",
  "asset.perpTag": "PERP 24/7 · базовий ринок {s}",
  "asset.noData": "Немає ринкових даних по цьому активу — завантажуються перші свічки.",
  "search.placeholder": "пошук активу… (nvd → NVDA)", "search.empty": "нічого не знайдено",
  "search.hint": "↑↓ переміщення · Enter обрати · Esc закрити",
  "fav.title": "Додати в обране",
  "disclaimer.tradfi": "Ціна контракту відрізняється від ціни базового активу; у нерабочий час базового ринку ціну формує сама біржа.",
  "vix.title": "VIX · ІНДЕКС СТРАХУ", "vix.range": "страх ↔ жадність",
  "vix.d24": "Δ24г", "vix.d7": "Δ7д", "vix.range7": "мін–макс 30д",
  "vix.note": "VIX (індекс волатильності CBOE) замість Fear & Greed — крипто-індекс не покриває акції.",
  "fc.days21": "21 торговий день", "fc.days5": "5 торгових днів", "fc.tradeDays": "торгових днів",
  "bt.tradfi": "Увага: результат акцій часто визначають звіти та новини, які форма графіка не бачить. Розриви днів (вихідні/свята) — не помилка моделі.",
};

const DICT: Record<Lang, Dict> = { uk, en };

export function makeT(lang: Lang) {
  const resolve = (key: keyof Dict): Val | RecVal => {
    const entry = DICT[lang][key] ?? DICT.en[key];
    return entry === undefined ? (key as string) : entry;
  };
  // t("mk.col")             → record of columns { n, sym, price, … }
  // t("hs.title", f, note)   → string; arguments go to the function as-is
  // t("common.loading", {x}) → string with {x} substitutions
  function t(key: RecKeys): RecVal;
  function t(key: `${RecKeys}.${string}`): string;
  function t(key: Exclude<keyof Dict, RecKeys>, ...args: any[]): string;
  function t(key: keyof Dict | `${RecKeys}.${string}`, ...args: any[]): string | RecVal {
    let entry: Val | RecVal;
    if (typeof key === "string" && key in (DICT[lang] as object) === false && key.includes(".")) {
      // path into a record value: "mk.col.sym" → DICT[lang]["mk.col"]["sym"]
      const dot = key.lastIndexOf(".");
      const head = key.slice(0, dot);
      const field = key.slice(dot + 1);
      const rec = (DICT[lang][head as RecKeys] ?? DICT.en[head as RecKeys] ?? {}) as RecVal;
      entry = rec[field] ?? key;
    } else {
      entry = resolve(key as keyof Dict);
    }
    if (typeof entry === "function") return entry(...args);
    if (typeof entry === "string") {
      const v = args.length > 0 && typeof args[0] === "object" ? (args[0] as Vars) : undefined;
      return fmt(entry, v);
    }
    return entry;
  }
  return t;
}

/** Locale tag for date/time formatting, follows the active language. */
export const langLocale: Record<Lang, string> = { uk: "uk-UA", en: "en-US" };
