"use client";

import { useEffect, useState } from "react";
import { Style } from "@/components/Style";
import { useStore, apiGet } from "@/lib/store";
import { Panel } from "@/components/Panel";
import { AnalogTimeline } from "@/components/panels/AnalogTimeline";
import { COLORS, fmtPct, fmtDate } from "@/lib/format";
import type { Analog } from "@/lib/types";

type Resp = {
  symbol: string;
  analogs: Analog[];
  windowLen: number;
  horizonDays: number;
  tf: string;
  t0: number;
  t1: number;
  current: number;
  currentT: number;
};

/** ANALOGS: full timeline + table of the top matches with their outcomes. */
export function AnalogsView() {
  const { symbol, swapKey, forecast, t } = useStore();
  const [data, setData] = useState<Resp | null>(null);
  const [sel, setSel] = useState<Analog | null>(null);

  const col = t("an.col") as Record<string, string>;
  const AN_COLS = {
    period: col.period,
    sim: col.sim,
    d1: col.d1,
    d7: col.d7,
    d30: col.d30,
  } as const;

  useEffect(() => {
    let dead = false;
    apiGet<Resp>("/api/analogs", { symbol, top: 50 })
      .then((r) => {
        if (!dead) setData(r);
      })
      .catch((e) => {
        // keep silent in UI, just don't leave the panel in loading state
        console.warn("[analogs]", e instanceof Error ? e.message : e);
        if (!dead) setData({ symbol, analogs: [], windowLen: 0, horizonDays: 0, tf: "1h", t0: 0, t1: 0, current: 0, currentT: 0 });
      });
    return () => {
      dead = true;
    };
  }, [symbol, swapKey, forecast?.computedAt]);

  return (
    <div className="an">
      <Panel title={t("an.timeline")} icon="▤" delay={80} className="an-tl">
        <AnalogTimeline />
      </Panel>

      <Panel title={t("an.list", symbol, data?.windowLen ?? "—")} icon="≡" delay={160} className="an-list" flush>
        <div className="lst scroll-thin">
          <div className="h mono">
            <span>{AN_COLS.period}</span><span>{AN_COLS.sim}</span><span>{AN_COLS.d1}</span><span>{AN_COLS.d7}</span><span>{AN_COLS.d30}</span>
          </div>
          {(data?.analogs ?? []).map((a) => (
            <div key={a.t} className={`r ${sel?.t === a.t ? "on" : ""}`} onClick={() => setSel(a)}>
              <span className="cy">{fmtDate(a.t)}</span>
              <span className="mono">
                <span className="simbar" style={{ width: `${a.sim * 100}%` }} />
                {(a.sim * 100).toFixed(0)}%
              </span>
              <span className={`mono ${a.r1d >= 0 ? "bull" : "bear"}`}>{fmtPct(a.r1d, 1)}</span>
              <span className={`mono ${a.r7d >= 0 ? "bull" : "bear"}`}>{fmtPct(a.r7d, 1)}</span>
              <span className={`mono ${a.r30d >= 0 ? "bull" : "bear"}`}>{fmtPct(a.r30d, 1)}</span>
            </div>
          ))}
          {!data?.analogs?.length && <div className="empty mono dim">{t("an.empty")}</div>}
        </div>
      </Panel>

      <Panel title={t("an.how")} icon="?" delay={240} className="an-how">
        <p className="how mono">
          {t("an.howText")}
        </p>
      </Panel>

      <Style>{`
        .an { display: grid; grid-template-columns: repeat(12, 1fr); grid-template-rows: calc(var(--u) * 300) 1fr; gap: calc(var(--u) * 8); flex: 1; min-height: 0; }
        .an-tl { grid-column: span 8; grid-row: span 2; }
        .an-list { grid-column: span 4; }
        .an-how { grid-column: span 4; }
        .lst { height: 100%; overflow: auto; font-family: "JetBrains Mono", monospace; font-size: var(--fs-xs); }
        .lst .h, .lst .r { display: grid; grid-template-columns: 1.2fr 1fr 0.9fr 0.9fr 0.9fr; gap: calc(var(--u) * 6); padding: calc(var(--u) * 5) calc(var(--u) * 14); align-items: center; }
        .lst .h { color: var(--dim); letter-spacing: 0.08em; position: sticky; top: 0; background: rgba(5,10,18,0.95); border-bottom: 1px solid var(--stroke); }
        .lst .r { cursor: pointer; border-bottom: 1px solid rgba(27,58,92,0.35); position: relative; }
        .lst .r:hover { background: rgba(45,212,255,0.07); }
        .lst .r.on { background: rgba(255,176,32,0.1); box-shadow: inset 3px 0 0 var(--amber); }
        .simbar { display: inline-block; height: calc(var(--u) * 5); background: linear-gradient(90deg, ${COLORS.cyan}, ${COLORS.bull}); margin-right: calc(var(--u) * 6); vertical-align: middle; opacity: 0.8; }
        .how { font-size: calc(var(--fs-xs) * 0.95); line-height: 1.75; color: var(--dim); }
        .empty { padding: calc(var(--u) * 10); }
        @media (max-width: 1024px) { .an { display: flex; flex-direction: column; } .an .panel { min-height: calc(var(--u) * 300); } }
      `}</Style>
    </div>
  );
}
