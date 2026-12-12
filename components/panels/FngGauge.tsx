"use client";

import { useEffect, useMemo, useState } from "react";
import { Style } from "@/components/Style";
import { useStore } from "@/lib/store";
import { COLORS } from "@/lib/format";
import { MoodSquad } from "@/components/panels/Agents";

/** FEAR & GREED: semicircular gauge + real history readouts (Δ24h / Δ7d / 7d range / spark).
 *  VIX mode (spec §C3/§C4): for non-crypto assets the same gauge reads `vix` (0..100 calm
 *  mapping, already done server-side) — only the source and the labels change. */
export function FngGauge() {
  const { fng, vix, asset, assets, t } = useStore();
  // non-crypto → VIX; empty universe → legacy crypto behaviour (spec §C4)
  const vixMode = assets.length > 0 && asset !== undefined && asset.caps.hasFNG === false;
  const data = vixMode ? vix : fng;
  const value = data?.value ?? 50;
  const [shown, setShown] = useState(50);

  // smooth needle swing toward the value
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setShown((s) => {
        const d = value - s;
        if (Math.abs(d) < 0.3) return value;
        return s + d * 0.08;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  const angle = -90 + (shown / 100) * 180; // -90..+90

  const color =
    value < 25 ? COLORS.bear : value < 45 ? "#FF7A45" : value < 55 ? COLORS.amber : value < 75 ? "#9BE85B" : COLORS.bull;
  const label = data?.label ?? "—";

  const ticks = Array.from({ length: 11 }, (_, i) => i * 10);

  // real history → Δ24h, Δ7d, 7d min/max and the sparkline
  const stats = useMemo(() => {
    const h = (data?.history ?? []).slice().sort((a, b) => a.t - b.t);
    if (h.length < 2) return null;
    const end = data?.updatedAt ?? h[h.length - 1].t;
    const pick = (ago: number) => {
      const target = end - ago;
      let best = h[0];
      for (const x of h) if (Math.abs(x.t - target) < Math.abs(best.t - target)) best = x;
      return best.v;
    };
    const week = h.filter((x) => x.t >= end - 7 * 864e5);
    const slice = week.length > 1 ? week : h;
    const lo = Math.min(...slice.map((x) => x.v));
    const hi = Math.max(...slice.map((x) => x.v));
    const spark = slice.slice(-28);
    const W = 200, H = 40;
    const pts = spark
      .map((x, i) => `${((i / Math.max(1, spark.length - 1)) * W).toFixed(1)},${(H - 3 - (x.v / 100) * (H - 6)).toFixed(1)}`)
      .join(" ");
    return { d24: value - pick(864e5), d7: value - pick(7 * 864e5), lo, hi, pts };
  }, [data?.history, data?.updatedAt, value]);

  const signed = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(0)}`;

  return (
    <div className="fng">
      <svg viewBox="0 0 200 132" className="gauge" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="fgArc" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={COLORS.bear} />
            <stop offset="45%" stopColor={COLORS.amber} />
            <stop offset="100%" stopColor={COLORS.bull} />
          </linearGradient>
          <filter id="fgGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="url(#fgArc)" strokeWidth="10" opacity="0.35" />

        {ticks.map((t) => {
          const a = ((-90 + (t / 100) * 180) * Math.PI) / 180;
          const x1 = 100 + Math.sin(a) * 72;
          const y1 = 100 - Math.cos(a) * 72;
          const x2 = 100 + Math.sin(a) * 64;
          const y2 = 100 - Math.cos(a) * 64;
          const xt = 100 + Math.sin(a) * 56;
          const yt = 100 - Math.cos(a) * 56;
          return (
            <g key={t}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={COLORS.dim} strokeWidth="1" />
              <text x={xt} y={yt} fill={COLORS.dim} fontSize="8" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
                {t}
              </text>
            </g>
          );
        })}

        <g transform={`rotate(${angle} 100 100)`} style={{ transition: "none" }}>
          <line x1="100" y1="100" x2="100" y2="34" stroke={color} strokeWidth="2.5" filter="url(#fgGlow)" />
          <circle cx="100" cy="100" r="6" fill={color} filter="url(#fgGlow)" />
        </g>

        <text x="100" y="84" fill={color} fontSize="30" textAnchor="middle" fontWeight="700" fontFamily="JetBrains Mono, monospace" filter="url(#fgGlow)">
          {Math.round(shown)}
        </text>
        <text x="100" y="128" fill={COLORS.dim} fontSize="9" textAnchor="middle" letterSpacing="2" fontFamily="JetBrains Mono, monospace">
          {label.toUpperCase()}
        </text>
      </svg>

      <div className="legend mono" data-prio="3">
        <span className="bear">FEAR</span>
        <span className="dim">
          {vixMode ? t("vix.range") : t("fng.range")} · {t("common.update")} {data ? new Date(data.updatedAt).toISOString().slice(5, 10) : "—"}
        </span>
        <span className="bull">GREED</span>
      </div>

      {stats && (
        <div className="fng-hist">
          <svg className="fng-spark" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden>
            <polygon points={`0,40 ${stats.pts} 200,40`} fill="rgba(45,212,255,0.10)" />
            <polyline points={stats.pts} fill="none" stroke={COLORS.cyan} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="fng-stats mono">
            <span>
              <i className="dim">{vixMode ? t("vix.d24") : t("fng.d24")}</i>
              <b style={{ color: stats.d24 >= 0 ? COLORS.bull : COLORS.bear }}>{signed(stats.d24)}</b>
            </span>
            <span>
              <i className="dim">{vixMode ? t("vix.d7") : t("fng.d7")}</i>
              <b style={{ color: stats.d7 >= 0 ? COLORS.bull : COLORS.bear }}>{signed(stats.d7)}</b>
            </span>
            <span>
              <i className="dim">{vixMode ? t("vix.range7") : t("fng.range7")}</i>
              <b>{stats.lo}–{stats.hi}</b>
            </span>
          </div>
        </div>
      )}

      {/* VIX footnote (spec §C3): why Fear & Greed is replaced for tradfi assets */}
      {vixMode && <p className="vix-note mono dim" data-prio="3">{t("vix.note")}</p>}

      <MoodSquad />

      <Style>{`
        .fng { display: flex; flex-direction: column; height: 100%; min-height: 0; gap: calc(var(--u) * 7); }
        .gauge { flex: 0 1 auto; min-height: 0; width: 100%; max-height: calc(var(--u) * 230); }
        .legend { display: flex; justify-content: space-between; font-size: calc(var(--fs-xs) * 1.04); letter-spacing: 0.06em; margin-top: calc(var(--u) * -2); }
        /* real-history readouts: sparkline + Δ24h / Δ7d / 7d min–max */
        .fng-hist { flex: 0 0 auto; display: flex; flex-direction: column; gap: calc(var(--u) * 4); }
        .fng-spark { display: block; width: 100%; height: calc(var(--u) * 42); }
        .fng-stats { display: flex; flex-wrap: wrap; justify-content: space-between; gap: calc(var(--u) * 3) calc(var(--u) * 6); font-size: calc(var(--fs-xs) * 1.02); }
        .fng-stats span { display: inline-flex; align-items: baseline; gap: calc(var(--u) * 4); min-width: 0; }
        .fng-stats i { font-style: normal; letter-spacing: 0.06em; white-space: nowrap; }
        .fng-stats b { font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
        /* VIX footnote (spec §C3) */
        .vix-note { flex: 0 0 auto; margin: 0; font-size: calc(var(--fs-xs) * 0.86); line-height: 1.45; letter-spacing: 0.03em; }
        /* compact crowd in a narrow panel */
        .fng .mood-squad { --ag-mini: calc(var(--u) * 21); margin-top: calc(var(--u) * 5); }
        .fng .ms-head { margin-bottom: calc(var(--u) * 4); font-size: calc(var(--fs-xs) * 0.94); gap: calc(var(--u) * 5); }
        .fng .ms-row { padding-top: calc(var(--u) * 11); gap: calc(var(--u) * 3); }
      `}</Style>
    </div>
  );
}
