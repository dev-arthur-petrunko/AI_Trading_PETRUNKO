"use client";

import { useEffect, useState } from "react";
import { Style } from "@/components/Style";
import { Panel } from "@/components/Panel";
import { useStore, apiGet } from "@/lib/store";
import { COLORS, fmtPct, fmtPrice } from "@/lib/format";
import { rsi as rsiCalc, realizedVol } from "@/lib/analyze";
import { runAI, type AiInput, type AiVerdict } from "@/components/ai/engine";

type AiState = {
  hourly: { count: number; first: number; last: number };
  daily: { count: number; first: string | null; last: string | null };
  monthly: { count: number; first: string | null; last: string | null };
  fullDays: number;
  nextHourAt: number;
  perSymbol: Record<string, { n: number; last: number }>;
  lastSnapshotAt: number;
};

export function useAiState() {
  const [st, setSt] = useState<AiState | null>(null);
  useEffect(() => {
    let dead = false;
    const pull = () =>
      apiGet<AiState>("/api/ai/state")
        .then((r) => !dead && setSt(r))
        .catch(() => {});
    pull();
    const t = setInterval(pull, 30000);
    return () => {
      dead = true;
      clearInterval(t);
    };
  }, []);
  return st;
}

/** Builds the AI-engine input from the current dashboard state + DB. */
export function useAiInput(): AiInput | null {
  const { symbol, stats, forecast, depth, fng, backtest, candles } = useStore();
  const st = useAiState();
  if (!forecast || !st) return null;
  const micro = (forecast as { micro?: { funding?: number; oiChange?: number } }).micro || {};
  // indicators straight from the loaded series — the model must never see a null
  // that the dashboard itself computes every second (RSI from MetricCards)
  const closes = candles.map((c) => c.c);
  const rsi = closes.length > 15 ? rsiCalc(closes, 14) : null;
  const volAnn = closes.length > 169 ? realizedVol(closes, 168, forecast.meta?.bpd ?? 24) : null;
  return {
    symbol,
    ts: Date.now(),
    price: stats[symbol]?.price ?? null,
    probUp: forecast.probUp,
    probDown: forecast.probDown,
    probFlat: forecast.probFlat,
    confidence: forecast.confidence,
    horizonDays: forecast.horizonDays,
    rsi,
    volAnn,
    fng: fng?.value ?? null,
    imbalance: depth?.imbalance ?? null,
    funding: micro.funding ?? null,
    oiChange: micro.oiChange ?? null,
    analogs: (forecast.analogs || []).slice(0, 5).map((a) => ({ label: a.label, sim: a.sim, r7d: a.r7d })),
    base: { hourly: st.hourly.count, daily: st.daily.count, monthly: st.monthly.count, fullDays: st.fullDays },
    hitRate: backtest?.computed ? backtest.hitRateAll : null,
    baseline: backtest?.computed ? backtest.baselineUp : null,
  };
}

/** AI engine panel: is the code connected + the verdict. Shared by the AI window and Forecasts. */
export function AiEnginePanel() {
  const input = useAiInput();
  const st = useAiState();
  const [verdict, setVerdict] = useState<AiVerdict | null>(null);
  const { t } = useStore();

  useEffect(() => {
    if (!input) return;
    try {
      setVerdict(runAI(input));
    } catch {
      setVerdict(null);
    }
  }, [input]);

  const ready = !!input && !!verdict;

  return (
    <div className="aieng">
      {!ready && (
        <div className="stub mono">
          <div className="stub-h">{t("ai.notConnected")}</div>
          <p>
            {t("ai.howToConnect")} <b>components/ai/engine.ts</b> → <b>runAI()</b>.
            {" "}{t("ai.promptRef")}
          </p>
          <p className="dim">
            {t("ai.material")}{" "}
            {st ? (
              <>
                {t("ai.hourlyPts")} <b className="cy">{st.hourly.count}</b> · {t("ai.days")}{" "}
                <b className="cy">{st.fullDays}</b> {t("ai.daysIn")} · {t("ai.monthsN")}{" "}
                <b className="cy">{st.monthly.count}</b>
              </>
            ) : (
              t("common.loading")
            )}
          </p>
          <p className="dim">
            {t("ai.nextSnapshot")}{" "}
            <b className="amber">
              {st ? new Date(st.nextHourAt).toISOString().slice(11, 16) + " UTC" : "…"}
            </b>
          </p>
        </div>
      )}

      {ready && verdict && (
        <div className="vd">
          <div className="vd-top mono">
            <span className={`vd-tag v-${verdict.verdict.toLowerCase()}`}>{verdict.verdict}</span>
            <span className="vd-conf">{t("fc.conf")} {Math.round(verdict.confidence)}%</span>
          </div>
          <p className="vd-sum">{verdict.summary}</p>
          <div className="vd-tags mono">
            {verdict.tags?.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </div>
      )}
      <Style>{aiEngCss}</Style>
    </div>
  );
}

const aiEngCss = `
.aieng { height: 100%; display: flex; flex-direction: column; min-height: 0; }
.stub { font-size: calc(var(--fs-xs) * 0.9); line-height: 1.6; color: var(--dim); border: 1px dashed rgba(88,172,202,0.45); padding: calc(var(--u) * 9); background: rgba(88,172,202,0.05); height: 100%; overflow: hidden; }
.stub-h { color: var(--cyan); letter-spacing: 0.14em; font-weight: 700; margin-bottom: calc(var(--u) * 6); }
.stub p { margin: 0 0 calc(var(--u) * 5); }
.stub b { color: var(--ink); font-weight: 600; }
.vd { display: flex; flex-direction: column; gap: calc(var(--u) * 6); height: 100%; }
.vd-top { display: flex; align-items: center; gap: calc(var(--u) * 8); }
.vd-tag { font-size: var(--fs-m); font-weight: 700; border: 1px solid; padding: 0 calc(var(--u) * 8); letter-spacing: 0.1em; }
.vd-tag.v-up { color: var(--bull); border-color: var(--bull); background: rgba(69,181,132,0.08); }
.vd-tag.v-down { color: var(--bear); border-color: var(--bear); background: rgba(208,93,108,0.08); }
.vd-tag.v-flat { color: var(--dim); border-color: var(--dim); }
.vd-conf { color: var(--cy, var(--cyan)); font-size: var(--fs-s); }
.vd-sum { font-size: var(--fs-s); line-height: 1.6; margin: 0; }
.vd-tags { display: flex; flex-wrap: wrap; gap: calc(var(--u) * 5); font-size: calc(var(--fs-xs) * 0.8); }
.vd-tags span { border: 1px solid var(--stroke); color: var(--cyan); padding: 0 calc(var(--u) * 6); }
`;

/** ============================================================
 * “AI” window — DB accumulation state + history for analysis.
 * ============================================================ */
export function AiView() {
  const { symbol, swapKey, t } = useStore();
  const st = useAiState();
  const [hourly, setHourly] = useState<Snapshot[]>([]);
  const [daily, setDaily] = useState<DailyRow[]>([]);
  const [monthly, setMonthly] = useState<MonthlyRow[]>([]);

  useEffect(() => {
    let dead = false;
    const pull = () => {
      Promise.all([
        apiGet<{ rows: Snapshot[] }>("/api/ai/series", { symbol, level: "hourly", limit: 48 }),
        apiGet<{ rows: DailyRow[] }>("/api/ai/series", { symbol, level: "daily", limit: 14 }),
        apiGet<{ rows: MonthlyRow[] }>("/api/ai/series", { symbol, level: "monthly", limit: 12 }),
      ])
        .then(([h, d, m]) => {
          if (dead) return;
          setHourly(h.rows || []);
          setDaily(d.rows || []);
          setMonthly(m.rows || []);
        })
        .catch(() => {});
    };
    pull();
    const t = setInterval(pull, 60000);
    return () => {
      dead = true;
      clearInterval(t);
    };
  }, [symbol, swapKey]);

  const counts = [
    { k: t("ai.hourly"), v: st?.hourly.count ?? "…", sub: st ? `${t("ai.next")} ${new Date(st.nextHourAt).toISOString().slice(11, 16)} UTC` : "" },
    { k: t("ai.fullDays"), v: st?.fullDays ?? "…", sub: st ? `${t("ai.daysIn")} ${st.daily.count}` : "" },
    { k: t("ai.monthly"), v: st?.monthly.count ?? "…", sub: st ? `${t("ai.period")} ${st.monthly.first ?? "—"} → ${st.monthly.last ?? "—"}` : "" },
    { k: t("ai.symbols"), v: st ? Object.keys(st.perSymbol).length : "…", sub: symbol },
  ];

  return (
    <div className="ai">
      <Panel title={t("ai.h1")} icon="◷" delay={80} className="ai-kpi">
        <div className="kpis">
          {counts.map((c) => (
            <div className="k" key={c.k}>
              <span className="kl mono">{c.k}</span>
              <span className="kv mono">{c.v}</span>
              <span className="ks mono dim">{c.sub}</span>
            </div>
          ))}
        </div>
        <p className="note mono dim">
          {t("ai.note")}
        </p>
      </Panel>

      <Panel title={t("ai.h2")} icon="⌬" delay={160} className="ai-engine">
        <AiEnginePanel />
      </Panel>

      <Panel title={`${t("ai.curveTitle")} · ${symbol}`} icon="∿" delay={240} className="ai-chart">
        <HourlyChart rows={hourly} t={t} />
      </Panel>

      <Panel title={t("ai.dailyTitle")} icon="▤" delay={320} className="ai-daily" flush>
        <div className="tbl scroll-thin mono">
          <div className="h"><span>{t("ai.colDay")}</span><span>{t("ai.colN")}</span><span>{t("ai.colPup")}</span><span>{t("ai.colConf")}</span><span>{t("ai.colPrice")}</span><span>{t("ai.colHit")}</span></div>
          {daily.map((d) => (
            <div className="r" key={d.day}>
              <span className="cy">{d.day.slice(5)}</span>
              <span className="dim">{d.n}</span>
              <span className={d.probUpAvg >= 0.5 ? "bull" : "bear"}>{fmtPct((d.probUpAvg ?? 0) - 0, 0)}</span>
              <span>{Math.round((d.confAvg ?? 0) * 100)}%</span>
              <span className="dim">{fmtPrice(d.priceClose ?? undefined, symbol)}</span>
              <span className="dim">{d.hitRate != null ? Math.round(d.hitRate * 100) + "%" : "—"}</span>
            </div>
          ))}
          {!daily.length && <div className="empty">{t("ai.emptyWait")}</div>}
        </div>
      </Panel>

      <Panel title={t("ai.monthlyTitle")} icon="▦" delay={400} className="ai-monthly" flush>
        <div className="tbl scroll-thin mono">
          <div className="h"><span>{t("ai.colMonth")}</span><span>{t("ai.colDays")}</span><span>{t("ai.colPup")}</span><span>{t("ai.colPrice")}</span><span>{t("ai.colHit")}</span></div>
          {monthly.map((m) => (
            <div className="r" key={m.month}>
              <span className="cy">{m.month}</span>
              <span className="dim">{m.days}</span>
              <span className={(m.probUpAvg ?? 0) >= 0.5 ? "bull" : "bear"}>{fmtPct(m.probUpAvg ?? 0, 0)}</span>
              <span className="dim">{fmtPrice(m.priceClose ?? undefined, symbol)}</span>
              <span className="dim">{m.hitRate != null ? Math.round(m.hitRate * 100) + "%" : "—"}</span>
            </div>
          ))}
          {!monthly.length && <div className="empty">{t("ai.emptyWait")}</div>}
        </div>
      </Panel>

      <Style>{aiCss}</Style>
    </div>
  );
}

type Snapshot = {
  ts: number;
  price: number | null;
  probUp: number;
  confidence: number;
  rsi: number | null;
  fng: number | null;
  hitRate: number | null;
};
type DailyRow = { day: string; n: number; probUpAvg: number; confAvg: number; priceClose: number | null; hitRate: number | null };
type MonthlyRow = { month: string; days: number; n: number; probUpAvg: number; priceClose: number | null; hitRate: number | null };

function HourlyChart({ rows, t }: { rows: Snapshot[]; t: (k: any, ...a: any[]) => string }) {
  if (!rows.length) return <div className="empty mono">{t("ai.curveEmpty")}</div>;
  const W = 600, H = 170;
  const pts = rows.map((r, i) => ({ x: (i / Math.max(1, rows.length - 1)) * W, v: r.probUp }));
  const toY = (v: number) => H - 10 - ((v - 0.3) / 0.4) * (H - 20); // 0.3..0.7 → 0..H
  const path = pts.map((p, i) => `${i ? "L" : "M"} ${p.x.toFixed(1)},${toY(clamp01(p.v)).toFixed(1)}`).join(" ");
  const last = rows[rows.length - 1];
  const above = pts.filter((p) => p.v >= 0.5).length / pts.length;

  return (
    <div className="hchart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="hc-svg">
        <line x1="0" y1={toY(0.5)} x2={W} y2={toY(0.5)} stroke={COLORS.dim} strokeWidth="0.7" strokeDasharray="5 6" opacity="0.6" />
        <path d={path} fill="none" stroke={COLORS.cyan} strokeWidth="2" strokeLinejoin="round" />
        <circle cx={pts[pts.length - 1].x} cy={toY(clamp01(last.probUp))} r="4" fill={COLORS.cyan} />
      </svg>
      <div className="hc-note mono dim">
        {t("ai.curveNote")} ·{" "}
        {t("ai.hourlyPts")} ≥50%: <b className="cy">{Math.round(above * 100)}%</b> ·{" "}
        {t("ai.next")} {fmtPct(last.probUp, 0)} (conf {Math.round((last.confidence ?? 0) * 100)}%) ·{" "}
        {new Date(last.ts).toISOString().slice(0, 16).replace("T", " ")} UTC
      </div>
      <Style>{`
        .hchart { display: flex; flex-direction: column; height: 100%; min-height: 0; gap: calc(var(--u) * 5); }
        .hc-svg { flex: 1; min-height: 0; width: 100%; background: rgba(5,10,18,0.5); border: 1px solid rgba(27,58,92,0.55); }
        .hc-note { font-size: calc(var(--fs-xs) * 0.82); flex: 0 0 auto; }
        .empty { color: var(--dim); font-size: var(--fs-xs); display: flex; align-items: center; justify-content: center; height: 100%; letter-spacing: 0.08em; }
      `}</Style>
    </div>
  );
}

const clamp01 = (v: number) => Math.max(0.3, Math.min(0.7, v));

const aiCss = `
.ai { display: grid; grid-template-columns: repeat(12, 1fr); grid-template-rows: calc(var(--u) * 165) calc(var(--u) * 300) 1fr; gap: calc(var(--u) * 8); flex: 1; min-height: 0; }
.ai-kpi { grid-column: span 5; }
.ai-engine { grid-column: span 3; }
.ai-daily { grid-column: span 4; }
.ai-chart { grid-column: span 5; }
.ai-monthly { grid-column: span 3; }
.kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: calc(var(--u) * 8); }
.k { border-left: calc(var(--u) * 3) solid var(--cyan); padding-left: calc(var(--u) * 8); display: flex; flex-direction: column; gap: calc(var(--u) * 3); min-width: 0; }
.kl { font-size: calc(var(--fs-xs) * 0.78); color: var(--dim); letter-spacing: 0.1em; white-space: nowrap; }
.kv { font-size: var(--fs-xl); font-weight: 700; color: var(--ink); font-variant-numeric: tabular-nums; line-height: 1.1; }
.ks { font-size: calc(var(--fs-xs) * 0.76); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.note { font-size: calc(var(--fs-xs) * 0.86); line-height: 1.55; margin-top: calc(var(--u) * 8); border-left: 2px solid var(--amber); padding-left: calc(var(--u) * 8); }
.tbl { height: 100%; overflow: auto; font-size: calc(var(--fs-xs) * 0.9); }
.tbl .h, .tbl .r { display: grid; grid-template-columns: 1.1fr 0.7fr 0.9fr 0.9fr 1.3fr 0.8fr; gap: calc(var(--u) * 6); padding: calc(var(--u) * 4) calc(var(--u) * 14); align-items: center; }
.ai-monthly .tbl .h, .ai-monthly .tbl .r { grid-template-columns: 1.1fr 0.8fr 0.9fr 1.3fr 0.8fr; }
.tbl .h { color: var(--dim); letter-spacing: 0.08em; position: sticky; top: 0; background: rgba(5,10,18,0.95); border-bottom: 1px solid var(--stroke); font-size: calc(var(--fs-xs) * 0.8); }
.tbl .r { border-bottom: 1px solid rgba(27,58,92,0.35); font-variant-numeric: tabular-nums; }
.tbl .r:hover { background: rgba(88,172,202,0.06); }
.tbl .empty { grid-column: 1 / -1; color: var(--dim); letter-spacing: 0.08em; padding: calc(var(--u) * 14); }
@media (max-width: 1024px) {
  .ai { display: flex; flex-direction: column; }
  .ai .panel { min-height: calc(var(--u) * 220); }
  .kpis { grid-template-columns: repeat(2, 1fr); }
}
`;
