"use client";

import { useStore } from "@/lib/store";
import { Style } from "@/components/Style";
import { Panel } from "@/components/Panel";
import { Disclaimer, EfoToggle } from "@/components/Chrome";

/** ABOUT: mission, method, sources, honesty rules, disclaimer. */
export function AboutView() {
  const { health, latencyMs, connected, t } = useStore();

  return (
    <div className="ab">
      <Panel title={t("ab.title")} icon="◇" delay={80} className="ab-main">
        <div className="cols scroll-thin">
          <section>
            <h3>{t("ab.what")}</h3>
            <p dangerouslySetInnerHTML={{ __html: t("ab.whatText") }} />
            <h3>{t("ab.how")}</h3>
            <ol dangerouslySetInnerHTML={{ __html: t("ab.howList") }} />
            <h3>{t("ab.rules")}</h3>
            <ul dangerouslySetInnerHTML={{ __html: t("ab.rulesList") }} />
          </section>

          <section>
            <h3>{t("ab.sources")}</h3>
            <ul dangerouslySetInnerHTML={{ __html: t("ab.sourcesList") }} />
            <h3>{t("ab.arch")}</h3>
            <p dangerouslySetInnerHTML={{ __html: t("ab.archText") }} />
            <h3>{t("ab.status")}</h3>
            <div className="status mono">
              <div><span className="dim">WebSocket:</span> <b className={connected ? "bull" : "amber"}>{connected ? t("ui.wsConnected") : t("ui.wsReconnect")}</b></div>
              <div><span className="dim">{t("ui.latency")}:</span> <b className="cy">{t("ui.ms", { n: latencyMs })}</b></div>
              <div><span className="dim">Binance:</span> <b className={health.alive.binance ? "bull" : "bear"}>{health.alive.binance ? t("ui.alive") : t("ui.down")}</b> <span className="dim">{t("ui.ms", { n: health.latency.binance })}</span></div>
              <div><span className="dim">Bybit:</span> <b className={health.alive.bybit ? "bull" : "bear"}>{health.alive.bybit ? t("ui.alive") : t("ui.down")}</b> <span className="dim">{t("ui.ms", { n: health.latency.bybit })}</span></div>
              <div><span className="dim">{t("ab.activeSrc")}:</span> <b className="cy">{health.active.toUpperCase()}</b></div>
            </div>
            <div className="efo">
              <span className="dim mono">{t("ab.heavy")} </span>
              <EfoToggle />
            </div>
          </section>
        </div>
        <div className="disc-foot">
          <Disclaimer />
        </div>
      </Panel>

      <Style>{`
        .ab { display: flex; flex-direction: column; flex: 1; min-height: 0; }
        .ab-main { flex: 1; }
        .cols { display: grid; grid-template-columns: 1fr 1fr; gap: calc(var(--u) * 24); height: 100%; overflow: auto; padding-right: calc(var(--u) * 8); }
        h3 { margin: 0 0 calc(var(--u) * 6); font-size: var(--fs-m); color: var(--cyan); letter-spacing: 0.16em; text-transform: uppercase; font-weight: 600; }
        h3:not(:first-child) { margin-top: calc(var(--u) * 14); }
        p, li { font-size: var(--fs-s); line-height: 1.7; color: var(--ink); margin: 0 0 calc(var(--u) * 6); }
        ol, ul { margin: 0; padding-left: calc(var(--u) * 18); }
        li { margin-bottom: calc(var(--u) * 4); }
        b { color: var(--amber); font-weight: 600; }
        .status { display: flex; flex-direction: column; gap: calc(var(--u) * 5); font-size: var(--fs-s); border: 1px solid var(--stroke); padding: calc(var(--u) * 10); background: rgba(5,10,18,0.5); }
        .status .dim, .status .cy, .status .bull, .status .bear, .status .amber { letter-spacing: 0.04em; }
        .efo { margin-top: calc(var(--u) * 12); display: flex; align-items: center; gap: calc(var(--u) * 8); }
        .disc-foot { padding-top: calc(var(--u) * 8); border-top: 1px dashed rgba(27,58,92,0.7); margin-top: calc(var(--u) * 8); }
        @media (max-width: 1024px) { .cols { grid-template-columns: 1fr; } }
      `}</Style>
    </div>
  );
}
