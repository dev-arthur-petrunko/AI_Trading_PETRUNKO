"use client";

import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { Style } from "@/components/Style";
import { RollNumber } from "@/components/RollNumber";
import { fmtPrice, fmtCompact, fmtPct } from "@/lib/format";

/**
 * HERO PRICE STRIP (spec v3 §B5): one horizontal strip instead of a Price panel —
 *   BTC/USDT 59,871.64 ▼2.20%  VOL $1.20B  H 61.4k  L 58.9k
 * The split-flap throttles: ticks faster than 400 ms render WITHOUT column animation.
 */
export function HeroStrip() {
  const { symbol, stat, connected, asset, t } = useStore();
  const up = (stat?.chg ?? 0) >= 0;

  // session status of the underlying market (spec §C4): crypto → "24/7",
  // tradfi → OPEN / CLOSED by the session calendar (perp trades 24/7 — see title)
  const crypto = asset === undefined || asset.caps.class === "CRYPTO";
  const open = asset?.session.open ?? true;
  const sessionLabel = crypto ? (asset?.session.label || "24/7") : open ? t("asset.session.open") : t("asset.session.closed");
  const sessionColor = open ? "#19F58A" : "#FFB020";
  // perp tag (spec §C4): PERP 24/7 · underlying market {open|closed}
  const perpTag = t("asset.perpTag", { s: open ? "open" : "closed" });

  // split-flap throttling: updates faster than 400 ms don’t “spin” the columns
  const [fast, setFast] = useState(false);
  const lastTick = useRef(0);
  const fastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const now = Date.now();
    if (now - lastTick.current < 400 && stat?.price !== undefined) {
      setFast(true);
      if (fastTimer.current) clearTimeout(fastTimer.current);
      fastTimer.current = setTimeout(() => setFast(false), 500);
    }
    lastTick.current = now;
    return () => {
      if (fastTimer.current) clearTimeout(fastTimer.current);
    };
  }, [stat?.price]);

  return (
    <div className="hstrip mono">
      <span className="sym head-font">
        {symbol}<span className="dim">/USDT</span>
      </span>
      {/* market-session badge (spec §C4): OPEN/CLOSED for tradfi, 24/7 for crypto */}
      <span
        className="sess"
        style={{ color: sessionColor, borderColor: sessionColor }}
        title={crypto ? undefined : asset?.caps.perpNote ?? undefined}
        data-prio="2"
      >
        {sessionLabel}
      </span>
      {!crypto && (
        <span className="sess-tag dim" title={asset?.caps.perpNote ?? undefined} data-prio="3">
          {perpTag}
        </span>
      )}
      <RollNumber
        value={stat?.price ?? 0}
        format={(v) => (v ? fmtPrice(v, symbol) : "—")}
        className={`hprice ${up ? "glow-bull" : "glow-bear"}${fast ? " fast" : ""}`}
      />
      <span className={`chg ${up ? "bull" : "bear"}`} data-prio="1">
        {up ? "▲" : "▼"}{Math.abs(stat?.chg ?? 0).toFixed(2)}%
      </span>
      <span className="dim" data-prio="2">VOL ${fmtCompact(stat?.vol)}</span>
      <span className="dim" data-prio="2">H {fmtPrice(stat?.high, symbol)}</span>
      <span className="dim" data-prio="3">L {fmtPrice(stat?.low, symbol)}</span>
      <span className={`src ${connected ? "cy" : "amber"}`}>{connected ? "● LIVE" : "○ SYNC"}</span>
      <Style>{`
        .hstrip {
          display: flex; align-items: baseline; justify-content: center; flex-wrap: wrap;
          gap: calc(var(--u) * 14); padding: calc(var(--u) * 6) calc(var(--u) * 12);
          border-top: 1px solid rgba(27,58,92,0.5); border-bottom: 1px solid rgba(27,58,92,0.5);
          font-size: var(--fs-s); letter-spacing: 0.06em;
        }
        .hstrip .sym { font-size: var(--fs-m); font-weight: 700; letter-spacing: 0.14em; }
        .hstrip .hprice { font-size: clamp(28px, 3.2vw, 56px); font-weight: 700; line-height: 1; }
        /* a digit cell is fixed at 1em + throttles without animation (§B5) */
        .hstrip .hprice.fast .roll .strip { transition-duration: 0.01s; }
        .hstrip .chg { font-weight: 700; }
        /* session badge (spec §C4): open → bull green, closed → amber */
        .hstrip .sess {
          font-size: var(--fs-xs); letter-spacing: 0.12em; font-weight: 700;
          border: 1px solid currentColor; padding: calc(var(--u) * 2) calc(var(--u) * 7);
          text-shadow: 0 0 10px currentColor;
        }
        .hstrip .sess-tag {
          font-size: calc(var(--fs-xs) * 0.9); letter-spacing: 0.06em;
          border-bottom: 1px dashed rgba(27,58,92,0.7); cursor: help;
        }
        .hstrip .src { font-size: var(--fs-xs); letter-spacing: 0.1em; }
        @container (max-width: 0px) { .hstrip { justify-content: flex-start; } }
      `}</Style>
    </div>
  );
}
