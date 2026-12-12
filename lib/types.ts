// Client-side types mirroring the server payloads.

export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };

export type StatsRow = {
  price?: number;
  chg?: number;
  high?: number;
  low?: number;
  vol?: number;
  src?: string;
  altPrice?: number;
};

export type Stats = Record<string, StatsRow>;

export type Analog = {
  t: number;
  idx?: number;
  sim: number;
  r1d: number;
  r7d: number;
  r30d: number;
  label: string;
};

export type TimelineEntry = { t: number; sim: number; r7d: number; r30d: number; src: string };

export type ForecastBrief = {
  probUp: number;
  probDown: number;
  probFlat: number;
  confidence: number;
  clearEdge: boolean;
  edge: number;
  horizonDays: number;
  count: number;
  upCount: number;
  best: { label: string; t: number; sim: number; r?: number } | null;
  second: { label: string; t: number; sim: number } | null;
  components: {
    analogs: { w: number; p: number };
    technical: { w: number; p: number };
    micro: { w: number; p: number };
    regime: { w: number; p: number };
    total: number;
  };
  medianMove: { d1: number; d7: number; d30: number };
  spread: { d7: number };
  bins: { centers: number[]; shares: number[] };
  implied?: {
    d1: { p10: number; p50: number; p90: number; mean: number };
    d7: { p10: number; p50: number; p90: number; mean: number };
    d30: { p10: number; p50: number; p90: number; mean: number };
  };
  analogs?: Analog[];
  computedAt: number;
  enoughData: boolean;
  timelineTop: number;
  text: string;
  meta: { tf: string; windowLen: number; bpd: number; bars: number; at: number } | null;
  micro: { funding?: number; oiChange?: number; oi?: number };
  /** horizon calendar: "calendar" (crypto 7/30 d) | "trading" (tradfi 5/21 trading days) */
  cal?: "calendar" | "trading";
};

export type BacktestBrief = {
  computed: boolean;
  n: number;
  taken: number;
  coverage: number;
  hitRateAll: number;
  hitRateTaken: number;
  baselineUp: number;
  horizonDays: number;
  note: string;
  from: number;
  to: number;
  tf: string;
  ms: number;
  calibration?: { lo: number; hi: number; predicted: number; realized: number; n: number }[];
  equity?: { strategy: number; hold: number };
};

export type FeedEvent = {
  id: number;
  icon: string;
  kind: "trade" | "whale" | "wall" | "ai" | "sys";
  sym?: string;
  side?: "buy" | "sell" | "bid" | "ask";
  price?: number;
  qty?: number;
  usd?: number;
  text?: string;
  t: number;
};

export type DepthMsg = {
  symbol: string;
  imbalance: number;
  bids: [number, number][];
  asks: [number, number][];
  ts: number;
};

export type FngData = {
  value: number;
  label: string;
  updatedAt: number;
  history: { t: number; v: number }[];
  /** raw VIX level (tradfi mode only) — the value above is the 0..100 calm mapping */
  raw?: number;
  lo?: number;
  hi?: number;
};

export type RankRow = { id: string; mcap: number; change: number };

/** Asset classes (spec v3 §C1). */
export type AssetClass = "CRYPTO" | "EQUITY" | "METAL" | "ENERGY" | "INDEX";

/** Capability object (spec v3 §C4) — panels without a capability are hidden. */
export type AssetCaps = {
  class: AssetClass;
  name: string;
  quote: string;
  hasOrderBook: boolean;
  hasFunding: boolean;
  hasFNG: boolean; // crypto only → otherwise the VIX gauge
  hasVIX: boolean;
  hasIntraday: boolean;
  daysPerYear: number; // 365 crypto / 252 tradfi (§C3)
  tradingCalendar: boolean; // horizons 7d/30d = 5/21 trading days
  priceSource: string;
  historySource: string;
  delayed: boolean;
  sessionCalendar: "24/7" | "futures" | "us-equity";
  perpNote: string | null;
  tvSymbol?: string; // official TradingView widget symbol (calc-free, embed only)
};

export type AssetSession = { kind: string; open: boolean; label: string };

export type AssetMeta = {
  id: string;
  cls: AssetClass;
  name: string;
  caps: AssetCaps;
  session: AssetSession;
  venue: { binance: boolean; bybit: boolean };
};

export type Health = {
  source: string;
  active: string;
  alive: Record<string, boolean>;
  ws: Record<string, boolean>;
  latency: Record<string, number>;
};
