"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Style } from "@/components/Style";
import { useStore } from "@/lib/store";
import { fmtPrice, fmtCompact, fmtQty } from "@/lib/format";

/** ORDER BOOK DEPTH: mirrored histogram, bids left / asks right, walls pulsing. */
export function OrderBook() {
  const { depth, symbol, stat, t } = useStore();

  const bids = depth?.bids ?? [];
  const asks = depth?.asks ?? [];
  const mid = stat?.price ?? ((bids[0]?.[0] ?? 0) + (asks[0]?.[0] ?? 0)) / 2;

  // TOTAL levels (asks + bids) that FIT the container height, min 6 — the book
  // must always show both sides; each side gets half of the visible window.
  const bookRef = useRef<HTMLDivElement>(null);
  const [fitRows, setFitRows] = useState(10);
  useEffect(() => {
    const el = bookRef.current;
    if (!el) return;
    const measure = () => {
      const row = el.querySelector(".lvl") as HTMLElement | null;
      // natural row height: flex can compress a row (clientHeight), but never its
      // content (scrollHeight) — measuring the compressed value overestimates how
      // many rows fit and locks the book in a clipped state.
      const rowH = row ? Math.max(row.getBoundingClientRect().height, row.scrollHeight) : 24;
      const h = el.clientHeight;
      if (h < 4) return;
      const n = Math.max(6, Math.min(24, Math.floor((h + 2) / (rowH + 2))));
      setFitRows((v) => (v === n ? v : n));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const iv = setInterval(measure, 1200);
    return () => { ro.disconnect(); clearInterval(iv); };
  }, []);

  const { rows, maxQty, wallLevel, bidN, askN } = useMemo(() => {
    const askN = Math.max(1, Math.floor(fitRows / 2));
    const bidN = Math.max(1, fitRows - askN);
    // asks worst → best on top, bids best → worst below (best ask meets best bid)
    const a = asks.slice(0, askN).reverse();
    const b = bids.slice(0, bidN);
    const all = [...b, ...a];
    const maxQty = Math.max(1e-9, ...all.map(([, q]) => q));
    // wall = largest single level (highlighted + pulsing)
    let wall: [number, number] | null = null;
    for (const lvl of all) if (!wall || lvl[1] > wall[1]) wall = lvl;
    const rows = [
      ...a.map(([p, q]) => ({ side: "ask" as const, p, q })),
      ...b.map(([p, q]) => ({ side: "bid" as const, p, q })),
    ];
    return { rows, maxQty, wallLevel: wall, bidN, askN };
  }, [depth, fitRows]);

  const imbalance = depth?.imbalance ?? 0;

  // spread + visible-depth totals (top levels that actually fit the window)
  const bookStats = useMemo(() => {
    const b = bids.slice(0, bidN);
    const a = asks.slice(0, askN);
    const sum = (arr: [number, number][]) => arr.reduce((s, [p, q]) => s + p * q, 0);
    const bestBid = b[0]?.[0];
    const bestAsk = a[0]?.[0];
    const spread = bestBid !== undefined && bestAsk !== undefined ? bestAsk - bestBid : undefined;
    const bps = spread !== undefined && mid > 0 ? (spread / mid) * 1e4 : undefined;
    return { bidUsd: sum(b), askUsd: sum(a), spread, bps, levels: b.length + a.length };
  }, [bids, asks, bidN, askN, mid]);

  return (
    <div className="ob">
      <div className="imb">
        <div className="imb-bar">
          <div className="imb-bid" style={{ width: `${50 + imbalance * 50}%` }} />
          <div className="imb-mid" />
        </div>
        <div className="imb-lbl mono">
          <span className="bull">BID {Math.round((0.5 + imbalance / 2) * 100)}%</span>
          <span className="dim" data-prio="2">{t("ob.imbalance")} {imbalance >= 0 ? "+" : ""}{(imbalance * 100).toFixed(1)}%</span>
          <span className="bear">ASK {Math.round((0.5 - imbalance / 2) * 100)}%</span>
        </div>
        <div className="ob-meta mono">
          <span>
            <i className="dim">{t("ob.spread")}</i>
            <b className="cy">
              {bookStats.spread !== undefined ? `${fmtPrice(bookStats.spread, symbol)} · ${bookStats.bps?.toFixed(3)}bp` : "—"}
            </b>
          </span>
          <span data-prio="2">
            <i className="dim">{t("ob.depth")} · {bookStats.levels} lvl</i>
            <b>
              <span className="bull">${fmtCompact(bookStats.bidUsd)}</span>
              <span className="dim"> / </span>
              <span className="bear">${fmtCompact(bookStats.askUsd)}</span>
            </b>
          </span>
        </div>
      </div>

      <div className="book" ref={bookRef}>
        {rows.length === 0 && <div className="empty mono">{t("ob.loading")}</div>}
        {rows.map((r, i) => {
          const isWall = wallLevel && r.p === wallLevel[0] && r.q === wallLevel[1];
          const w = (r.q / maxQty) * 100;
          return (
            <div className={`lvl ${r.side}`} key={`${r.side}-${r.p}-${i}`}>
              <div
                className={`fill ${isWall ? "wall" : ""}`}
                style={{
                  width: `${w}%`,
                  background:
                    r.side === "bid"
                      ? "rgba(69,181,132,0.16)"
                      : "rgba(208,93,108,0.16)",
                  borderRight:
                    r.side === "bid" ? "2px solid rgba(69,181,132,0.7)" : "2px solid rgba(208,93,108,0.7)",
                  left: r.side === "ask" ? undefined : 0,
                  right: r.side === "ask" ? 0 : undefined,
                }}
              />
              <span className={`px mono ${r.side === "bid" ? "bull" : "bear"}`}>
                {fmtPrice(r.p, symbol)}
              </span>
              <span className="qty mono">{fmtQty(r.q)}</span>
            </div>
          );
        })}
      </div>

      <div className="mid mono">
        MID {fmtPrice(mid, symbol)}
        {wallLevel && (
          <span className="wall-tag amber">
            {t("feed.wall")} {fmtCompact(wallLevel[0] * wallLevel[1])}$
          </span>
        )}
      </div>

      <Style>{`
        .ob { display: flex; flex-direction: column; height: 100%; gap: calc(var(--u) * 4); min-height: 0; }
        .imb { flex: 0 0 auto; }
        .imb-bar { position: relative; height: calc(var(--u) * 7); background: rgba(208,93,108,0.2); overflow: hidden; }
        .imb-bid { position: absolute; left: 0; top: 0; bottom: 0; background: rgba(69,181,132,0.35); border-right: 2px solid var(--bull); transition: width 0.6s ease; }
        .imb-mid { position: absolute; left: 50%; top: 0; bottom: 0; width: 1px; background: rgba(200,213,228,0.5); }
        .imb-lbl { display: flex; flex-wrap: wrap; justify-content: space-between; gap: calc(var(--u) * 2) calc(var(--u) * 5); font-size: calc(var(--fs-xs) * 1.04); margin-top: calc(var(--u) * 2); letter-spacing: 0.06em; }
        .ob-meta { display: flex; justify-content: space-between; gap: calc(var(--u) * 6); flex-wrap: wrap; font-size: calc(var(--fs-xs) * 0.96); margin-top: calc(var(--u) * 3); letter-spacing: 0.04em; }
        .ob-meta span { display: inline-flex; align-items: baseline; gap: calc(var(--u) * 5); min-width: 0; }
        .ob-meta i { font-style: normal; white-space: nowrap; text-transform: uppercase; }
        .ob-meta b { font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .book { flex: 1; display: flex; flex-direction: column; gap: 2px; min-height: 0; overflow: hidden; }
        /* rows keep their natural height (never flex-shrunk → text can't be clipped);
           when the window shrinks the row count re-measures instead */
        .lvl { position: relative; flex: 0 0 auto; display: flex; justify-content: space-between; align-items: center; font-size: calc(var(--fs-s) * 1.12); padding: calc(var(--u) * 1.5) calc(var(--u) * 7); min-height: calc(var(--u) * 20); }
        .lvl .fill { position: absolute; top: 0; bottom: 0; transition: width 0.4s ease; }
        .lvl .fill.wall { animation: wallPulse 1.1s ease-in-out infinite; }
        @keyframes wallPulse { 0%,100% { opacity: 0.55; } 50% { opacity: 1; } }
        .lvl .px, .lvl .qty { position: relative; z-index: 1; }
        .lvl .qty { color: var(--ink); font-variant-numeric: tabular-nums; }
        .mid { display: flex; justify-content: space-between; white-space: nowrap; overflow: hidden; font-size: calc(var(--fs-s) * 1.08); color: var(--cyan); letter-spacing: 0.08em; border-top: 1px dashed rgba(39,60,83,0.8); padding-top: calc(var(--u) * 2); }
        .wall-tag { font-size: calc(var(--fs-xs) * 0.9); margin-left: auto; padding-left: calc(var(--u) * 6); white-space: nowrap; }
        /* narrow book: MID alone on its line — the wall tag returns on wider panels */
        @container panel (max-width: 205px) { .wall-tag { display: none; } }
        .empty { color: var(--dim); font-size: var(--fs-xs); }
        /* phone: tall --u makes the desktop row min-height wasteful — compact rows, both sides stay visible */
        @media (max-width: 699px) {
          .lvl { font-size: var(--fs-s); padding: calc(var(--u) * 2) calc(var(--u) * 5); min-height: calc(var(--u) * 14); }
        }
      `}</Style>
    </div>
  );
}
