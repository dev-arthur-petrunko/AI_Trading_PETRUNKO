"use client";

import { useEffect, useRef, useState } from "react";
import { Style } from "./Style";
import { useStore } from "@/lib/store";
import type { FeedEvent } from "@/lib/types";
import { hms, fmtPrice, fmtCompact, fmtPct, fmtQty, COLORS } from "@/lib/format";

/** Intro overlay: line scan → panels reveal → sphere assembles from points. */
export function IntroOverlay() {
  const { intro, t } = useStore();
  return (
    <div className={`intro ${intro ? "" : "done"}`} aria-hidden={!intro}>
      <div className="intro-line" />
      <div className="intro-label mono">{t("intro")}</div>
      <Style>{`
        .intro-label {
          position: absolute; bottom: 12%; font-size: var(--fs-xs);
          letter-spacing: 0.4em; color: var(--cyan); text-transform: uppercase;
          animation: blink 1.2s steps(2) infinite;
        }
        @keyframes blink { 50% { opacity: 0.25; } }
      `}</Style>
    </div>
  );
}

/** LIVE FEED: newest events on top with typewriter effect, old ones fade. */
export function LiveFeed({ max = 12 }: { max?: number }) {
  const { events, t } = useStore();
  const shown = events.slice(0, max);

  // session counters per kind (whole buffer, not just the visible rows)
  const cnt = { buy: 0, sell: 0, whale: 0, ai: 0 };
  for (const e of events) {
    if (e.side === "buy" || e.side === "bid") cnt.buy++;
    else if (e.side === "sell" || e.side === "ask") cnt.sell++;
    if (e.kind === "whale") cnt.whale++;
    if (e.kind === "ai") cnt.ai++;
  }

  return (
    <div className="feed scroll-thin">
      <div className="feed-hd mono">
        <span className="bull">▲ {cnt.buy}</span>
        <span className="bear">▼ {cnt.sell}</span>
        <span className="dim">WHL {cnt.whale}</span>
        <span className="dim">AI {cnt.ai}</span>
        <span className="dim">Σ {events.length}</span>
      </div>
      {shown.length === 0 && <div className="empty mono">{t("feed.empty")}</div>}
      {shown.map((ev, i) => (
        <FeedRow key={ev.id} ev={ev} index={i} />
      ))}
      <Style>{`
        .feed { display: flex; flex-direction: column; gap: calc(var(--u) * 4); height: 100%; overflow: hidden; }
        .feed-hd { flex: 0 0 auto; display: flex; flex-wrap: wrap; gap: calc(var(--u) * 4) calc(var(--u) * 9); font-size: calc(var(--fs-xs) * 0.98);
          letter-spacing: 0.08em; border-bottom: 1px dashed rgba(27,58,92,0.7); padding-bottom: calc(var(--u) * 3); }
        .empty { color: var(--dim); font-size: var(--fs-xs); letter-spacing: 0.1em; }
      `}</Style>
    </div>
  );
}

function FeedRow({ ev, index }: { ev: FeedEvent; index: number }) {
  const { t } = useStore();
  const color =
    ev.kind === "ai" ? COLORS.amber
    : ev.kind === "whale" ? COLORS.amber
    : ev.side === "buy" || ev.side === "bid" ? COLORS.bull
    : ev.side === "sell" || ev.side === "ask" ? COLORS.bear
    : COLORS.cyan;

  const icon = ev.kind === "ai" ? "AI" : ev.kind === "whale" ? "WHL" : ev.kind === "wall" ? "WLL" : ev.kind === "sys" ? "SYS" : "TRD";

  let text = "";
  if (ev.kind === "trade" || ev.kind === "whale") {
    text = `${ev.sym} ${ev.side === "buy" ? t("feed.buy") : t("feed.sell")} ${fmtQty(ev.qty)} ${ev.side === "buy" ? "▲" : "▼"}`;
  } else if (ev.kind === "wall") {
    text = `${ev.sym} ${t("feed.wall")} ${fmtPrice(ev.price, ev.sym)} ${ev.side === "bid" ? "▲" : "▼"}`;
  } else {
    text = ev.text || "";
  }

  return (
    <div
      className={`feed-row ${index > 5 ? "faded" : ""}`}
      style={{ animationDelay: "0ms" }}
    >
      <span className="ts mono dim">{hms(ev.t)}</span>
      <span className="mk" style={{ color, borderColor: color }}>{icon}</span>
      <span className="typed body" style={{ color: index === 0 ? COLORS.ink : undefined }}>
        {text}
      </span>
      {ev.usd !== undefined && <span className="usd mono dim">${fmtCompact(ev.usd)}</span>}
      <Style>{`
        .feed { font-family: "JetBrains Mono", monospace; font-size: calc(var(--fs-xs) * 1.06); }
        /* the big dashboard feed has room — noticeably larger type; satellites keep the base size */
        .panel .feed { font-size: calc(var(--fs-xs) * 1.3); }
        .feed-row { display: flex; align-items: baseline; gap: calc(var(--u) * 5); line-height: 1.48; }
        .feed-row .ts { opacity: 0.75; flex: 0 0 auto; }
        .feed-row .mk {
          flex: 0 0 auto; font-size: calc(var(--fs-xs) * 0.86); border: 1px solid; padding: 0 calc(var(--u) * 4);
          letter-spacing: 0.04em;
        }
        .feed-row .body { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .feed-row .usd { flex: 0 0 auto; font-variant-numeric: tabular-nums; }
        /* satellite card is a 100-ish px container: drop the USD column so the row never clips */
        @container arc (max-width: 180px) {
          .feed-row { gap: calc(var(--u) * 3); }
          .feed-row .usd { display: none; }
          .feed-row .mk { padding: 0 calc(var(--u) * 2); }
        }
        @container arc (max-width: 140px) {
          .feed-row .ts { display: none; }
        }
        .empty { letter-spacing: 0.12em; }
      `}</Style>
    </div>
  );
}
