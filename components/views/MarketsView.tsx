"use client";

import { useStore } from "@/lib/store";
import { Style } from "@/components/Style";
import { Panel } from "@/components/Panel";
import { LiveCandles } from "@/components/panels/LiveCandles";
import { OrderBook } from "@/components/panels/OrderBook";
import { TradingViewWidget } from "@/components/TradingViewWidget";
import { fmtPrice, fmtPct, fmtCompact } from "@/lib/format";
import { SYMBOLS } from "@/lib/store";
import { CLASS_DOT } from "@/components/Chrome";

const MK_COLS: readonly string[] = ["mk.col.n", "mk.col.sym", "mk.col.price", "mk.col.chg", "mk.col.high", "mk.col.low", "mk.col.vol", "mk.col.src"];

/** MARKETS: our candle chart + official TradingView widget + full market table. */
export function MarketsView() {
  const { symbol, setSymbol, stats, rank, t, assets, asset } = useStore();
  const pills = rank.length ? rank.map((r) => r.id) : SYMBOLS;
  // official TradingView symbol of the asset (spec §C2), legacy crypto fallback
  const tvSymbol = asset?.caps.tvSymbol ?? `BINANCE:${symbol}USDT`;
  const dotOf = (id: string) =>
    CLASS_DOT[assets.find((a) => a.id === id)?.cls ?? "CRYPTO"] ?? CLASS_DOT.CRYPTO;

  return (
    <div className="mk">
      <Panel title={t("mk.own", symbol)} icon="▮" delay={80} className="mk-chart" flush>
        <div style={{ padding: "calc(var(--u) * 8)", height: "100%" }}>
          <LiveCandles />
        </div>
      </Panel>

      <Panel title={t("mk.tv")} icon="◫" delay={160} className="mk-tv">
        <TradingViewWidget symbol={tvSymbol} />
      </Panel>

      <Panel title={t("p.book")} icon="⇅" delay={240} className="mk-ob">
        <OrderBook />
      </Panel>

      <Panel title={t("mk.table")} icon="▦" delay={320} className="mk-table" flush>
        <div className="mkt scroll-thin">
          <div className="h mono">
            {MK_COLS.map((c) => (
              <span key={c}>{t(c as any) as unknown as string}</span>
            ))}
          </div>
          {pills.map((id, i) => {
            const s = stats[id];
            const up = (s?.chg ?? 0) >= 0;
            return (
              <div key={id} className={`r ${id === symbol ? "on" : ""}`} onClick={() => setSymbol(id)}>
                <span className="dim">{i + 1}</span>
                <span className="sym">
                  {/* class indicator inside the symbol cell — the 8-col grid stays intact (spec §C1) */}
                  <i className="cls-dot" style={{ background: dotOf(id) }} aria-hidden />
                  {id}
                </span>
                <span className="mono">{fmtPrice(s?.price, id)}</span>
                <span className={`mono ${up ? "bull" : "bear"}`}>{fmtPct((s?.chg ?? 0) / 100)}</span>
                <span className="mono dim">{fmtPrice(s?.high, id)}</span>
                <span className="mono dim">{fmtPrice(s?.low, id)}</span>
                <span className="mono dim">${fmtCompact(s?.vol)}</span>
                <span className="mono cy">{s?.src ?? "—"}</span>
              </div>
            );
          })}
        </div>
      </Panel>

      <Style>{`
        .mk { display: grid; grid-template-columns: repeat(12, 1fr); grid-template-rows: calc(var(--u) * 430) 1fr; gap: calc(var(--u) * 8); flex: 1; min-height: 0; }
        .mk-chart { grid-column: span 4; }
        .mk-tv { grid-column: span 8; }
        .mk-ob { grid-column: span 3; }
        .mk-table { grid-column: span 9; }
        .mkt { height: 100%; overflow: auto; font-family: "JetBrains Mono", monospace; font-size: var(--fs-xs); }
        .mkt .h, .mkt .r { display: grid; grid-template-columns: 40px 1fr 1.3fr 1fr 1.2fr 1.2fr 1.2fr 1fr; gap: calc(var(--u) * 8); padding: calc(var(--u) * 5) calc(var(--u) * 14); align-items: center; }
        .mkt .h { color: var(--dim); letter-spacing: 0.1em; position: sticky; top: 0; background: rgba(5,10,18,0.95); border-bottom: 1px solid var(--stroke); }
        .mkt .r { cursor: pointer; border-bottom: 1px solid rgba(27,58,92,0.35); transition: background 0.15s; }
        .mkt .r:hover { background: rgba(45,212,255,0.07); }
        .mkt .r.on { background: rgba(25,245,138,0.1); box-shadow: inset 3px 0 0 var(--bull); }
        .mkt .sym { color: var(--ink); font-weight: 700; letter-spacing: 0.06em; display: inline-flex; align-items: center; gap: calc(var(--u) * 5); }
        /* 6×6 class indicator chip next to the ticker (spec §C1) */
        .mkt .cls-dot { width: 6px; height: 6px; min-width: 6px; display: inline-block; border-radius: 1px; }
        @media (max-width: 1024px) {
          .mk { display: flex; flex-direction: column; }
          .mk .panel { min-height: calc(var(--u) * 280); }
          .mkt .h span:nth-child(n+5), .mkt .r span:nth-child(n+5) { display: none; }
          .mkt .h, .mkt .r { grid-template-columns: 30px 1fr 1.3fr 1fr; }
        }
      `}</Style>
    </div>
  );
}
