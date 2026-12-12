"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Style } from "./Style";
import { useStore, CATEGORIES } from "@/lib/store";
import { LANGS, type TKey } from "@/lib/i18n";
import { utcClock, fmtPrice, fmtCompact, fmtPct, COLORS } from "@/lib/format";
import type { Sub } from "@/lib/store";

/** Class indicator square of an asset (spec §C1: ticker + a small colour chip, no logos). */
export const CLASS_DOT: Record<string, string> = {
  CRYPTO: "#2DD4FF",
  EQUITY: "#8A7BFF",
  METAL: "#FFB020",
  ENERGY: "#FF7A45",
  INDEX: "#7FE3FF",
};

const NAV: { id: Sub; key: TKey }[] = [
  { id: "dash", key: "nav.dash" },
  { id: "markets", key: "nav.markets" },
  { id: "forecast", key: "nav.forecast" },
  { id: "history", key: "nav.history" },
  { id: "analogs", key: "nav.analogs" },
  { id: "backtest", key: "nav.backtest" },
  { id: "ai", key: "nav.ai" },
  { id: "about", key: "nav.about" },
];

export function TopBar() {
  const { sub, setSub, source, setSource, health, connected, latencyMs, t, lang, setLang, symbol, setSymbol, stat, forecast, searchOpen, setSearchOpen } = useStore();
  const [clock, setClock] = useState<string | null>(null);
  // sticky TopBar + compact line once the title scrolls away (spec v3 §A)
  const [compact, setCompact] = useState(false);

  // Global ⌘K / Ctrl+K search palette (spec §C1) — TopBar is mounted on every view
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSearchOpen]);

  useEffect(() => {
    setClock(utcClock());
    const ti = setInterval(() => setClock(utcClock()), 1000);
    const onScroll = () => setCompact(window.scrollY > 80);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearInterval(ti);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <>
      <header className="topbar">
      <div className="brand" onClick={() => setSub("dash")}>
        <span className="logo">⟁</span>
        <span className="brand-name head-font">PETRUNKO<span className="cy">.AI</span></span>
      </div>

      <nav className="nav">
        {NAV.map((n) => (
          <button
            key={n.id}
            className={`nav-item ${sub === n.id ? "on" : ""}`}
            onClick={() => setSub(n.id)}
          >
            {t(n.key)}
          </button>
        ))}
      </nav>

      <div className={`compactline mono ${compact ? "on" : ""}`} aria-hidden>
        <b>{symbol}</b>
        <span className="mono">{stat?.price !== undefined ? fmtPrice(stat.price, symbol) : "—"}</span>
        <span className={forecast && forecast.probUp >= 0.5 ? "bull" : "bear"}>
          P↑ {forecast ? (forecast.probUp * 100).toFixed(1) + "%" : "—"}
        </span>
      </div>

      <div className="right">
        <div className="lang" role="group" aria-label={t("ui.langAria")}>
          {LANGS.map((l) => (
            <button
              key={l.id}
              className={`lang-btn ${lang === l.id ? "on" : ""}`}
              onClick={() => setLang(l.id)}
              aria-pressed={lang === l.id}
            >
              {l.label}
            </button>
          ))}
        </div>
        <span className="clock mono">{clock ?? "--:--:-- UTC"}</span>
        <span className="live-dot" title={connected ? t("ui.wsConnected") : t("ui.wsReconnect")}>
          <i style={{ background: connected ? undefined : COLORS.dim }} />
          {connected ? t("live") : t("sync")}
        </span>
        <span className="lat mono" title={t("ui.latency")}>
          {latencyMs}ms
        </span>
        <div className="src" role="group" aria-label={t("ui.srcAria")}>
          {(["binance", "bybit", "auto"] as const).map((s) => (
            <button
              key={s}
              className={`src-btn ${source === s ? "on" : ""}`}
              onClick={() => setSource(s)}
              title={
                s === "auto"
                  ? t("ui.auto")
                  : `${s.toUpperCase()}: ${health.alive[s] ? t("ui.alive") : t("ui.down")} · ${t("ui.ms", { n: health.latency[s] ?? 0 })}`
              }
            >
              {s === "auto" ? t("src.auto") : s.toUpperCase()}
              <em
                className="src-dot"
                style={{
                  background: s === "auto" ? COLORS.cyan : health.alive[s] ? COLORS.bull : COLORS.bear,
                }}
              />
            </button>
          ))}
        </div>
      </div>

      <Style>{`
        .topbar {
          height: calc(var(--u) * 56);
          min-height: 44px;
          display: flex; align-items: center; gap: calc(var(--u) * 14);
          padding: 0 calc(var(--u) * 16);
          border-bottom: 1px solid var(--stroke);
          background: linear-gradient(180deg, rgba(10,20,35,0.9), rgba(5,10,18,0.7));
          backdrop-filter: blur(6px);
          position: sticky; top: 0; z-index: 30;
        }
        /* compact line (spec v3 §A): asset · price · P↑ — appears once the title scrolls away */
        .compactline {
          display: inline-flex; align-items: center; gap: calc(var(--u) * 8);
          font-size: var(--fs-xs); letter-spacing: 0.08em; color: var(--ink);
          max-width: 0; opacity: 0; overflow: hidden; white-space: nowrap;
          transition: max-width 0.3s ease, opacity 0.25s ease;
          border-left: 1px solid var(--stroke);
        }
        .compactline.on { max-width: calc(var(--u) * 340); opacity: 1; padding-left: calc(var(--u) * 10); }
        .compactline b { color: var(--cyan); font-weight: 700; }
        .brand { display: flex; align-items: center; gap: calc(var(--u) * 8); cursor: pointer; }
        .brand .logo { color: var(--cyan); font-size: calc(var(--u) * 22); text-shadow: 0 0 12px var(--cyan); }
        .brand-name { font-size: var(--fs-m); letter-spacing: 0.22em; font-weight: 700; }
        .nav { display: flex; gap: calc(var(--u) * 2); flex: 1; min-width: 0; overflow: hidden; }
        .nav-item {
          background: transparent; border: 1px solid transparent; color: var(--dim);
          font-family: "Rajdhani", sans-serif; font-weight: 600;
          font-size: var(--fs-s); letter-spacing: 0.12em; text-transform: uppercase;
          padding: calc(var(--u) * 6) calc(var(--u) * 10); cursor: pointer;
          transition: all 0.16s ease; white-space: nowrap;
        }
        .nav-item:hover { color: var(--ink); border-color: rgba(45,212,255,0.35); }
        .nav-item.on {
          color: #03130b; background: var(--cyan); border-color: var(--cyan);
          box-shadow: 0 0 14px rgba(45,212,255,0.45); font-weight: 700;
        }
        .right { display: flex; align-items: center; gap: calc(var(--u) * 12); }
        .clock { font-size: var(--fs-s); color: var(--cyan); letter-spacing: 0.08em; }
        .lat { font-size: var(--fs-xs); color: var(--dim); }
        .src { display: flex; gap: calc(var(--u) * 4); }
        .src-btn {
          display: inline-flex; align-items: center; gap: 5px;
          background: rgba(10,20,35,0.8); border: 1px solid var(--stroke); color: var(--dim);
          font-family: "JetBrains Mono", monospace; font-size: var(--fs-xs);
          padding: calc(var(--u) * 5) calc(var(--u) * 8); cursor: pointer;
          letter-spacing: 0.08em; transition: all 0.16s;
        }
        .src-btn:hover { color: var(--ink); border-color: var(--cyan); }
        .src-btn.on { color: var(--ink); border-color: var(--cyan); background: rgba(45,212,255,0.12); box-shadow: 0 0 10px rgba(45,212,255,0.3) inset; }
        .src-dot { width: calc(var(--u) * 6); height: calc(var(--u) * 6); min-width: 5px; min-height: 5px; border-radius: 50%; display: inline-block; }
        @media (max-width: 1024px) {
          .topbar { flex-wrap: wrap; height: auto; padding: calc(var(--u) * 8); }
          .nav { order: 3; width: 100%; overflow-x: auto; }
          .right { flex-wrap: wrap; }
        }
      `}</Style>
      </header>

      {/* ⌘K search palette (spec §C1): global keydown lives in TopBar — always mounted.
          Rendered OUTSIDE the header: .topbar has backdrop-filter → would trap position:fixed. */}
      {searchOpen && <SearchPalette onPick={setSymbol} />}
    </>
  );
}

export function TitleBlock() {
  const { swapKey, t } = useStore();
  const [glitch, setGlitch] = useState(false);

  useEffect(() => {
    let alive = true;
    const loop = () => {
      if (!alive) return;
      const wait = 8000 + Math.random() * 2000; // rare glitch every 8–10s
      setTimeout(() => {
        if (!alive) return;
        setGlitch(true);
        setTimeout(() => alive && setGlitch(false), 300);
        loop();
      }, wait);
    };
    loop();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="title-block" key={swapKey}>
      <h1 className={`glitch title-breath ${glitch ? "on" : ""}`} data-text="AI TRADING PETRUNKO">
        AI TRADING PETRUNKO
      </h1>
      <p className="sub mono">{t("brand.sub")}</p>
      <Style>{`
        .title-block { text-align: center; padding: calc(var(--u) * 6) 0 calc(var(--u) * 4); position: relative; z-index: 5; }
        h1 {
          margin: 0;
          font-family: "Orbitron", sans-serif;
          font-size: var(--fs-xl);
          font-weight: 800;
          letter-spacing: 0.28em;
          color: var(--ink);
        }
        .sub { margin: calc(var(--u) * 4) 0 0; font-size: var(--fs-xs); letter-spacing: 0.32em; color: var(--dim); text-transform: uppercase; }
        @media (max-width: 1024px) {
          h1 { font-size: calc(var(--u) * 34); letter-spacing: 0.16em; }
          .sub { letter-spacing: 0.14em; }
        }
      `}</Style>
    </div>
  );
}

export function CoinPills() {
  const {
    symbol, setSymbol, stats, swapKey, t, pills: storePills, assets, rank,
    category, setCategory, fav, toggleFav,
  } = useStore();

  // pills come from the store (category-aware, spec §C1); inside CRYPTO keep rank order first
  const pills = useMemo(() => {
    if (category !== "CRYPTO" || !rank.length) return storePills;
    const pos = new Map(rank.map((r, i) => [r.id, i]));
    return [...storePills].sort((a, b) => {
      const ra = pos.get(a) ?? Infinity;
      const rb = pos.get(b) ?? Infinity;
      if (ra !== rb) return ra - rb;
      return storePills.indexOf(a) - storePills.indexOf(b);
    });
  }, [category, rank, storePills]);

  const ref = useRef<HTMLDivElement>(null);
  const dotOf = (id: string) => CLASS_DOT[assets.find((a) => a.id === id)?.cls ?? "CRYPTO"] ?? CLASS_DOT.CRYPTO;

  return (
    <div className="pills-wrap" key={swapKey}>
      {/* category tabs (spec §C1) — one thin scrollable row above the pills */}
      <div className="cats">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            className={`cat-tab ${category === c ? "on" : ""}`}
            onClick={() => setCategory(c)}
            aria-pressed={category === c}
          >
            {t(`cat.${c === "STAR" ? "star" : c}` as TKey)}
          </button>
        ))}
      </div>

      <div className="pills" ref={ref}>
        {pills.map((s, i) => {
          const chg = stats[s]?.chg;
          const active = symbol === s;
          return (
            <Fragment key={s}>
              <button
                className={`pill ${active ? "on" : ""}`}
                onClick={() => setSymbol(s)}
                title={t("ui.rank", { n: i + 1 })}
              >
                <span className="cls-dot" style={{ background: dotOf(s), boxShadow: `0 0 6px ${dotOf(s)}` }} aria-hidden />
                <span className="sym">{s}</span>
                {chg !== undefined && (
                  <span className={`chg mono ${chg >= 0 ? "bull" : "bear"}`}>{fmtPct(chg / 100, 1)}</span>
                )}
              </button>
              {/* ★ right of the ACTIVE pill toggles favourites (spec §C1) — one small button only */}
              {active && (
                <button
                  className={`fav-btn ${fav.includes(s) ? "on" : ""}`}
                  onClick={() => toggleFav(s)}
                  title={t("fav.title")}
                  aria-pressed={fav.includes(s)}
                >
                  ★
                </button>
              )}
            </Fragment>
          );
        })}
      </div>

      <Style>{`
        .pills-wrap { display: flex; flex-direction: column; align-items: center; gap: calc(var(--u) * 6); padding: calc(var(--u) * 4) 0; }
        /* category tabs (spec §C1): thin nav-style buttons, one row, scroll on mobile */
        .cats {
          display: flex; gap: calc(var(--u) * 4); max-width: 100%;
          overflow-x: auto; scrollbar-width: none; -ms-overflow-style: none;
        }
        .cats::-webkit-scrollbar { display: none; }
        .cat-tab {
          background: transparent; border: 1px solid transparent; color: var(--dim);
          font-family: "Rajdhani", sans-serif; font-weight: 600;
          font-size: var(--fs-s); letter-spacing: 0.12em; text-transform: uppercase;
          padding: calc(var(--u) * 4) calc(var(--u) * 10); cursor: pointer;
          transition: all 0.16s ease; white-space: nowrap; flex: 0 0 auto;
        }
        .cat-tab:hover { color: var(--ink); border-color: rgba(45,212,255,0.35); }
        .cat-tab.on {
          color: #03130b; background: var(--cyan); border-color: var(--cyan);
          box-shadow: 0 0 14px rgba(45,212,255,0.45); font-weight: 700;
        }
        .pills { display: flex; gap: calc(var(--u) * 6); flex-wrap: wrap; justify-content: center; align-items: center; }
        .pill {
          display: inline-flex; align-items: center; gap: calc(var(--u) * 7);
          border: 1px solid var(--stroke); background: rgba(10,20,35,0.7); color: var(--dim);
          font-family: "JetBrains Mono", monospace; font-size: var(--fs-xs);
          padding: calc(var(--u) * 5) calc(var(--u) * 11); cursor: pointer;
          letter-spacing: 0.1em; transition: all 0.18s ease;
        }
        .pill:hover { border-color: var(--cyan); color: var(--ink); transform: translateY(-1px); }
        .pill.on {
          color: #03130b; background: var(--bull); border-color: var(--bull);
          box-shadow: 0 0 16px rgba(25,245,138,0.5); font-weight: 700;
        }
        .pill .chg { font-size: calc(var(--fs-xs) * 0.92); }
        .pill.on .chg { color: #03130b !important; }
        /* 6×6 class indicator (spec §C1) — no logos, colour chip only */
        .pill .cls-dot { width: 6px; height: 6px; min-width: 6px; display: inline-block; box-shadow: 0 0 6px currentColor; }
        .pill.on .cls-dot { outline: 1px solid rgba(3,19,11,0.55); }
        /* ★ toggle of the active pill (spec §C1) */
        .fav-btn {
          border: 1px solid var(--stroke); background: rgba(10,20,35,0.7); color: var(--dim);
          font-size: var(--fs-xs); line-height: 1; padding: calc(var(--u) * 5) calc(var(--u) * 8);
          cursor: pointer; transition: all 0.18s ease;
        }
        .fav-btn:hover { color: var(--amber); border-color: var(--amber); }
        .fav-btn.on { color: var(--amber); border-color: var(--amber); box-shadow: 0 0 10px rgba(255,176,32,0.4); }
      `}</Style>
    </div>
  );
}

/** ⌘K search palette (spec §C1): filter by ticker OR name (nvd → NVDA), ↑↓/Enter/Esc. */
function SearchPalette({ onPick }: { onPick: (id: string) => void }) {
  const { assets, setSearchOpen, t } = useStore();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // substring match over ticker and name — "nvd" finds NVDA (NVIDIA)
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return assets;
    return assets.filter(
      (a) => a.id.toLowerCase().includes(needle) || a.name.toLowerCase().includes(needle),
    );
  }, [assets, q]);

  const pick = (id: string) => {
    onPick(id);
    setSearchOpen(false);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIdx((i) => Math.min(i + 1, Math.max(0, list.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (list[idx]) pick(list[idx].id);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setSearchOpen(false);
    }
  };

  return (
    <div className="srch-ov" onClick={() => setSearchOpen(false)}>
      <div className="srch" onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setIdx(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={t("search.placeholder")}
          aria-label={t("search.placeholder")}
        />
        <div className="srch-list">
          {list.length === 0 && <div className="srch-empty">{t("search.empty")}</div>}
          {list.map((a, i) => (
            <button
              key={a.id}
              className={`srch-item ${i === idx ? "on" : ""}`}
              onMouseEnter={() => setIdx(i)}
              onClick={() => pick(a.id)}
            >
              <span
                className="cls-dot"
                style={{ background: CLASS_DOT[a.cls] ?? CLASS_DOT.CRYPTO, boxShadow: `0 0 6px ${CLASS_DOT[a.cls] ?? CLASS_DOT.CRYPTO}` }}
                aria-hidden
              />
              <span className="srch-id">{a.id}</span>
              <span className="srch-name">{a.name}</span>
            </button>
          ))}
        </div>
        <div className="srch-hint">{t("search.hint")}</div>
      </div>
      <Style>{`
        /* ⌘K palette (spec §C1): fixed overlay over everything */
        .srch-ov {
          position: fixed; inset: 0; z-index: 100;
          background: rgba(3,8,15,0.78); backdrop-filter: blur(4px);
          -webkit-backdrop-filter: blur(4px);
          display: flex; align-items: flex-start; justify-content: center;
          padding: calc(var(--u) * 90) calc(var(--u) * 12) calc(var(--u) * 12);
        }
        .srch {
          width: min(560px, 92vw); background: rgba(8,16,28,0.97);
          border: 1px solid var(--cyan); box-shadow: 0 0 30px rgba(45,212,255,0.25);
          display: flex; flex-direction: column; overflow: hidden;
        }
        .srch input {
          background: transparent; border: 0; outline: none; color: var(--ink);
          font-family: "JetBrains Mono", monospace; font-size: var(--fs-m);
          padding: calc(var(--u) * 12) calc(var(--u) * 14);
          border-bottom: 1px solid var(--stroke); letter-spacing: 0.06em;
        }
        .srch input::placeholder { color: var(--dim); }
        .srch-list { max-height: calc(var(--u) * 300); overflow-y: auto; }
        .srch-item {
          display: flex; align-items: center; gap: calc(var(--u) * 8);
          width: 100%; text-align: left; background: transparent; border: 0;
          border-bottom: 1px solid rgba(27,58,92,0.35);
          padding: calc(var(--u) * 7) calc(var(--u) * 14); cursor: pointer;
          color: var(--dim); font-family: "JetBrains Mono", monospace; font-size: var(--fs-s);
        }
        .srch-item .cls-dot { width: 6px; height: 6px; min-width: 6px; display: inline-block; }
        .srch-item .srch-id { color: var(--ink); font-weight: 700; letter-spacing: 0.08em; }
        .srch-item .srch-name { color: var(--dim); font-size: var(--fs-xs); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .srch-item.on { background: rgba(45,212,255,0.12); }
        .srch-item.on .srch-id { color: var(--cyan); }
        .srch-empty { padding: calc(var(--u) * 14); color: var(--dim); font-family: "JetBrains Mono", monospace; font-size: var(--fs-s); text-align: center; }
        .srch-hint {
          padding: calc(var(--u) * 6) calc(var(--u) * 14); color: var(--dim);
          font-family: "JetBrains Mono", monospace; font-size: calc(var(--fs-xs) * 0.95);
          letter-spacing: 0.06em; border-top: 1px solid var(--stroke);
        }
      `}</Style>
    </div>
  );
}

export function Ticker() {
  // bottom strip iterates the category pills (spec §C1), not the rank list
  const { stats, setSymbol, symbol, pills } = useStore();
  const row = pills.map((id) => ({ id, ...stats[id] }));

  const strip = (
    <>
      {row.map((r, i) => (
        <span
          key={`${r.id}-${i}`}
          className={`tick-item ${r.id === symbol ? "active" : ""}`}
          onClick={() => setSymbol(r.id)}
        >
          <b>{r.id}</b>{" "}
          <span className="mono">{fmtPrice(r.price, r.id)}</span>{" "}
          <span className={`mono ${r.chg !== undefined && r.chg >= 0 ? "bull" : "bear"}`}>
            {r.chg !== undefined ? `${r.chg >= 0 ? "▲" : "▼"}${Math.abs(r.chg).toFixed(2)}%` : "—"}
          </span>
          <span className="dim mono"> · VOL ${fmtCompact(r.vol)} · </span>
        </span>
      ))}
    </>
  );

  return (
    <div className="ticker">
      <div className="ticker-inner">
        {strip}
        {strip}
        {strip}
      </div>
      <Style>{`
        .ticker { height: calc(var(--u) * 28); min-height: 24px; font-size: var(--fs-s); position: relative; z-index: 20; }
        .ticker-inner { display: inline-block; white-space: nowrap; line-height: calc(var(--u) * 28); }
        .tick-item { cursor: pointer; padding: 0 calc(var(--u) * 4); }
        .tick-item b { color: var(--cyan); font-family: "JetBrains Mono", monospace; letter-spacing: 0.06em; }
        .tick-item.active b { color: var(--bull); }
        .tick-item:hover { background: rgba(45,212,255,0.08); }
        .dim { color: var(--dim); opacity: 0.7; }
      `}</Style>
    </div>
  );
}

export function EfoToggle() {
  const { eco, setEco, reduced, t } = useStore();
  return (
    <button
      className={`eco ${eco || reduced ? "on" : ""}`}
      onClick={() => setEco(!eco)}
      title={t("ui.ecoTitle")}
    >
      {eco || reduced ? "◼" : "◻"} {t("eco")}
      <Style>{`
        .eco {
          background: rgba(10,20,35,0.8); border: 1px solid var(--stroke); color: var(--dim);
          font-family: "JetBrains Mono", monospace; font-size: var(--fs-xs);
          padding: calc(var(--u) * 5) calc(var(--u) * 8); cursor: pointer; letter-spacing: 0.08em;
        }
        .eco.on { color: var(--amber); border-color: var(--amber); box-shadow: 0 0 10px rgba(255,176,32,0.35); }
      `}</Style>
    </button>
  );
}

export function Disclaimer({ compact = false }: { compact?: boolean }) {
  const { t } = useStore();
  return (
    <p className={`disclaimer ${compact ? "compact" : ""}`}>
      {t("disclaimer")}
      <Style>{`
        .disclaimer { color: var(--dim); font-size: var(--fs-xs); letter-spacing: 0.06em; text-align: center; margin: calc(var(--u) * 6) 0 0; }
        .disclaimer.compact { margin: 0; }
      `}</Style>
    </p>
  );
}
