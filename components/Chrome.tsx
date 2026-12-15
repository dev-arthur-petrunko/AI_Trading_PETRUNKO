"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Style } from "./Style";
import { useStore, CATEGORIES } from "@/lib/store";
import { LANGS, type TKey } from "@/lib/i18n";
import { utcClock, fmtPrice, fmtCompact, fmtPct, COLORS } from "@/lib/format";
import type { Sub } from "@/lib/store";

/** Class indicator square of an asset (spec §C1: ticker + a small colour chip, no logos). */
export const CLASS_DOT: Record<string, string> = {
  CRYPTO: "#58ACCA",
  EQUITY: "#978BD0",
  METAL: "#DCA347",
  ENERGY: "#E27C50",
  INDEX: "#88CADD",
};

const NAV: { id: Sub; key: TKey; ico: string }[] = [
  { id: "dash", key: "nav.dash", ico: "◈" },
  { id: "markets", key: "nav.markets", ico: "▤" },
  { id: "forecast", key: "nav.forecast", ico: "✳" },
  { id: "history", key: "nav.history", ico: "↺" },
  { id: "analogs", key: "nav.analogs", ico: "⌗" },
  { id: "backtest", key: "nav.backtest", ico: "◷" },
  { id: "ai", key: "nav.ai", ico: "⌬" },
  { id: "about", key: "nav.about", ico: "ⓘ" },
];

export function TopBar() {
  const { sub, setSub, source, setSource, health, connected, latencyMs, t, lang, setLang, symbol, setSymbol, stat, forecast, searchOpen, setSearchOpen } = useStore();
  const [clock, setClock] = useState<string | null>(null);
  const [glitch, setGlitch] = useState(false);

  // rare glitch of the title (moved into the TopBar to free the body for panels)
  useEffect(() => {
    let alive = true;
    const loop = () => {
      if (!alive) return;
      const wait = 8000 + Math.random() * 2000;
      setTimeout(() => {
        if (!alive) return;
        setGlitch(true);
        setTimeout(() => alive && setGlitch(false), 300);
        loop();
      }, wait);
    };
    loop();
    return () => { alive = false; };
  }, []);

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
    return () => clearInterval(ti);
  }, []);

  return (
    <>
      <header className="topbar">
      <div className="brand" onClick={() => setSub("dash")} title={t("brand.sub")}>
        <span className="logo">⟁</span>
        <span className="brand-txt">
          <span className={`brand-name head-font glitch ${glitch ? "on" : ""}`} data-text="AI TRADING PETRUNKO">
            AI TRADING PETRUNKO
          </span>
          <span className="brand-sub mono">{t("brand.sub")}</span>
        </span>
      </div>

      <nav className="nav">
        {NAV.map((n) => (
          <button
            key={n.id}
            className={`nav-item ${sub === n.id ? "on" : ""}`}
            onClick={() => setSub(n.id)}
            title={t(n.key)}
          >
            <span className="nav-ico" aria-hidden>{n.ico}</span>
            <span className="nav-lbl">{t(n.key)}</span>
          </button>
        ))}
      </nav>

      <div className="right">
        {/* pair selector — dropdown on the right (spec §C1): frees the whole body
            (categories+pills row) for panels; shows price + P↑ of the current pair */}
        <PairMenu symbol={symbol} statPrice={stat?.price} pup={forecast ? forecast.probUp : undefined} />

        {/* LIVE = feed connected (green); red only when the WS actually drops */}
        <span
          className={`live-dot ${connected ? "on" : ""}`}
          title={connected ? t("ui.liveHint") : t("ui.wsReconnect")}
        >
          <i />
          {connected ? t("live") : t("sync")}
        </span>

        <span className="clock mono">{clock ?? "--:--:-- UTC"}</span>
        <span className="lat mono" title={t("ui.latency")}>
          {latencyMs}ms
        </span>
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
              <span className="src-lbl">{s === "auto" ? t("src.auto") : s.toUpperCase()}</span>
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
        /* ---- TopBar: matte, compact; icons take over when the width is tight ---- */
        .topbar {
          height: calc(var(--u) * 56);
          min-height: 44px;
          display: flex; align-items: center; gap: calc(var(--u) * 10);
          padding: 0 calc(var(--u) * 14);
          border-bottom: 1px solid rgba(120,146,180,0.14);
          background: linear-gradient(180deg, rgba(16,23,34,0.94), rgba(11,16,24,0.92));
          backdrop-filter: blur(8px) saturate(0.85);
          position: sticky; top: 0; z-index: 30;
        }
        /* title lives in the brand block (spec §A — moved from the page body) */
        .brand { display: flex; align-items: center; gap: calc(var(--u) * 8); cursor: pointer; min-width: 0; flex: 0 1 auto; }
        .brand .logo { color: rgba(88,172,202,0.75); font-size: calc(var(--u) * 20); }
        .brand-txt { display: flex; flex-direction: column; min-width: 0; line-height: 1.1; }
        .brand-name {
          font-size: var(--fs-m); letter-spacing: 0.16em; font-weight: 700; white-space: nowrap;
          color: rgba(200,213,228,0.92); text-shadow: none;
        }
        .brand-sub {
          font-size: max(8px, calc(var(--u) * 9)); letter-spacing: 0.1em; color: rgba(110,136,166,0.75);
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: calc(var(--u) * 420);
        }
        .nav { display: flex; gap: 0; flex: 1 1 auto; min-width: 0; justify-content: center; }
        .nav-item {
          display: inline-flex; align-items: center; gap: calc(var(--u) * 5);
          background: transparent; border: 1px solid transparent; color: rgba(110,136,166,0.85);
          font-family: "Rajdhani", sans-serif; font-weight: 600;
          font-size: var(--fs-s); letter-spacing: 0.1em; text-transform: uppercase;
          padding: calc(var(--u) * 5) calc(var(--u) * 7); cursor: pointer;
          transition: color .16s ease, background .16s ease, border-color .16s ease; white-space: nowrap;
        }
        .nav-item:hover { color: rgba(200,213,228,0.95); border-color: rgba(120,146,180,0.3); }
        .nav-item.on {
          color: rgba(200,213,228,0.98); background: rgba(88,172,202,0.1);
          border-color: rgba(88,172,202,0.32); font-weight: 700;
        }
        .nav-ico { font-size: calc(var(--fs-s) * 1.05); opacity: 0.95; }
        /* right cluster: shrink, never wrap the bar */
        .right { display: flex; align-items: center; gap: calc(var(--u) * 7); flex: 0 0 auto; min-width: 0; }
        .clock { font-size: var(--fs-xs); color: rgba(88,172,202,0.8); letter-spacing: 0.06em; white-space: nowrap; }
        .lat { font-size: var(--fs-xs); color: rgba(110,136,166,0.7); white-space: nowrap; }
        .src { display: flex; gap: 3px; }
        .src-btn {
          display: inline-flex; align-items: center; gap: 4px;
          background: rgba(20,29,42,0.75); border: 1px solid rgba(120,146,180,0.2); color: rgba(110,136,166,0.8);
          font-family: "JetBrains Mono", monospace; font-size: max(8px, calc(var(--fs-xs) * 0.9));
          padding: calc(var(--u) * 4) calc(var(--u) * 6); cursor: pointer;
          letter-spacing: 0.06em; transition: all .16s; white-space: nowrap;
        }
        .src-btn:hover { color: rgba(200,213,228,0.95); border-color: rgba(88,172,202,0.4); }
        .src-btn.on { color: rgba(200,213,228,0.95); border-color: rgba(88,172,202,0.45); background: rgba(88,172,202,0.1); }
        .src-dot { width: 5px; height: 5px; min-width: 5px; min-height: 5px; border-radius: 50%; display: inline-block; }
        /* --- adaptive: drop words, keep icons (bar never overflows) --- */
        @media (max-width: 1599px) {
          .nav-item .nav-lbl { display: none; }
          .nav-item { padding: calc(var(--u) * 5) calc(var(--u) * 7); }
          .brand-sub { max-width: calc(var(--u) * 300); }
        }
        @media (max-width: 1365px) {
          .brand-sub { display: none; }
          .lat { display: none; }
        }
        @media (max-width: 1180px) {
          .src-lbl { display: none; } /* label-free buttons: ● only */
          .lang-btn { padding: calc(var(--u) * 4) calc(var(--u) * 5); }
          .pair-trigger .pt-price { display: none; }
        }
        @media (max-width: 1024px) {
          .topbar { flex-wrap: wrap; height: auto; padding: calc(var(--u) * 7) calc(var(--u) * 8); gap: calc(var(--u) * 6); }
          .nav { order: 3; width: 100%; justify-content: flex-start; overflow-x: auto; scrollbar-width: none; }
          .nav::-webkit-scrollbar { display: none; }
          .nav-item .nav-lbl { display: none; }
          .brand-sub { display: block; max-width: 100%; }
          .right { flex-wrap: nowrap; }
        }
        @media (max-width: 700px) {
          .clock { display: none; }
          .brand-name { font-size: calc(var(--fs-s) * 1.05); letter-spacing: 0.1em; }
        }
      `}</Style>
      </header>

      {/* ⌘K search palette (spec §C1): global keydown lives in TopBar — always mounted.
          Rendered OUTSIDE the header: .topbar has backdrop-filter → would trap position:fixed. */}
      {searchOpen && <SearchPalette onPick={setSymbol} />}
    </>
  );
}


/** Pair selector: dropdown menu on the right of the TopBar (spec §C1).
 *  Categories + pairs + ★ favourites in one compact menu — the page body keeps
 *  every pixel for panels (the old full-width pills row is gone). */
function PairMenu({ symbol, statPrice, pup }: { symbol: string; statPrice?: number; pup?: number }) {
  const { setSymbol, stats, t, pills: storePills, assets, rank, category, setCategory, fav, toggleFav } = useStore();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  // click outside / Esc closes (spec §C1 palette rules)
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // pills come from the store (category-aware); inside CRYPTO keep the rank order first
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

  const dotOf = (id: string) => CLASS_DOT[assets.find((a) => a.id === id)?.cls ?? "CRYPTO"] ?? CLASS_DOT.CRYPTO;
  const pick = (id: string) => { setSymbol(id); setOpen(false); };

  return (
    <div className="pairmenu" ref={wrapRef}>
      <button
        className={`pair-trigger mono ${open ? "on" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={t("ui.pairSelect")}
      >
        <span className="pt-dot" style={{ background: dotOf(symbol), boxShadow: `0 0 6px ${dotOf(symbol)}` }} aria-hidden />
        <b>{symbol}</b>
        <span className="pt-price">{statPrice !== undefined ? fmtPrice(statPrice, symbol) : "—"}</span>
        {pup !== undefined && (
          <span className={`pt-pup ${pup >= 0.5 ? "bull" : "bear"}`}>P↑{(pup * 100).toFixed(0)}%</span>
        )}
        <span className={`pt-caret ${open ? "on" : ""}`}>▾</span>
      </button>

      {open && (
        <div className="pair-pop" role="menu">
          {/* category tabs (spec §C1) */}
          <div className="cats scroll-thin">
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

          {/* pair list for the active category */}
          <div className="pair-list scroll-thin">
            {pills.map((s, i) => {
              const chg = stats[s]?.chg;
              const active = symbol === s;
              return (
                <Fragment key={s}>
                  <button
                    className={`pair-row ${active ? "on" : ""}`}
                    onClick={() => pick(s)}
                    title={t("ui.rank", { n: i + 1 })}
                  >
                    <span className="cls-dot" style={{ background: dotOf(s), boxShadow: `0 0 6px ${dotOf(s)}` }} aria-hidden />
                    <span className="pr-sym">{s}</span>
                    <span className="pr-name dim">{assets.find((a) => a.id === s)?.name}</span>
                    <span className="pr-price">{stats[s]?.price !== undefined ? fmtPrice(stats[s]?.price, s) : "—"}</span>
                    {chg !== undefined && (
                      <span className={`pr-chg ${chg >= 0 ? "bull" : "bear"}`}>{fmtPct(chg / 100, 1)}</span>
                    )}
                  </button>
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
          <div className="pair-hint mono dim">{t("search.hint")}</div>
        </div>
      )}

      <Style>{`
        /* pair selector: compact trigger + dropdown anchored to the TopBar's right */
        .pairmenu { position: relative; display: flex; align-items: center; }
        .pair-trigger {
          display: inline-flex; align-items: center; gap: calc(var(--u) * 6);
          background: rgba(20,29,42,0.8); border: 1px solid rgba(120,146,180,0.22); color: rgba(200,213,228,0.92);
          font-size: var(--fs-s); letter-spacing: 0.07em; font-family: "JetBrains Mono", monospace;
          padding: calc(var(--u) * 5) calc(var(--u) * 8); cursor: pointer;
          transition: border-color 0.16s ease, background 0.16s ease; white-space: nowrap;
        }
        .pair-trigger:hover, .pair-trigger.on { border-color: rgba(88,172,202,0.5); background: rgba(88,172,202,0.07); }
        .pair-trigger b { color: var(--cyan); font-weight: 700; }
        .pt-dot { width: 7px; height: 7px; min-width: 7px; border-radius: 50%; display: inline-block; }
        .pt-price { color: var(--ink); }
        .pt-pup { font-size: var(--fs-xs); }
        .pt-caret { color: var(--dim); transition: transform 0.2s ease; }
        .pt-caret.on { transform: rotate(180deg); }
        /* dropdown — top-right under the trigger, over the page */
        .pair-pop {
          position: absolute; top: calc(100% + var(--u) * 6); right: 0; z-index: 40;
          width: max-content; max-width: min(92vw, calc(var(--u) * 720));
          background: rgba(12,18,28,0.98); border: 1px solid rgba(88,172,202,0.4);
          box-shadow: 0 calc(var(--u) * 8) calc(var(--u) * 30) rgba(0,0,0,0.55);
          display: flex; flex-direction: column; overflow: hidden;
          animation: pairIn 0.14s ease-out;
        }
        @keyframes pairIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
        .pair-pop .cats {
          display: flex; gap: calc(var(--u) * 3); padding: calc(var(--u) * 6) calc(var(--u) * 8);
          border-bottom: 1px solid var(--stroke); overflow-x: auto; scrollbar-width: none;
        }
        .pair-pop .cats::-webkit-scrollbar { display: none; }
        .cat-tab {
          background: transparent; border: 1px solid transparent; color: var(--dim);
          font-family: "Rajdhani", sans-serif; font-weight: 600;
          font-size: var(--fs-xs); letter-spacing: 0.1em; text-transform: uppercase;
          padding: calc(var(--u) * 3) calc(var(--u) * 7); cursor: pointer;
          transition: all 0.16s ease; white-space: nowrap; flex: 0 0 auto;
        }
        .cat-tab:hover { color: var(--ink); border-color: rgba(88,172,202,0.35); }
        .cat-tab.on {
          color: var(--ink); background: rgba(88,172,202,0.14); border-color: rgba(88,172,202,0.55);
          font-weight: 700;
        }
        .pair-list {
          display: flex; flex-wrap: wrap; gap: 1px; padding: calc(var(--u) * 6);
          max-height: min(52vh, calc(var(--u) * 640)); overflow-y: auto; align-content: flex-start;
        }
        .pair-row {
          display: inline-flex; align-items: center; gap: calc(var(--u) * 7);
          flex: 0 1 auto; background: rgba(16,23,34,0.7); border: 1px solid var(--stroke);
          color: var(--dim); font-family: "JetBrains Mono", monospace; font-size: var(--fs-xs);
          padding: calc(var(--u) * 5) calc(var(--u) * 9); cursor: pointer;
          letter-spacing: 0.06em; transition: all 0.15s ease;
        }
        .pair-row:hover { border-color: var(--cyan); color: var(--ink); transform: translateY(-1px); }
        .pair-row.on { color: var(--ink); background: rgba(69,181,132,0.14); border-color: rgba(69,181,132,0.55); font-weight: 700; }
        .pair-row .pr-sym { color: inherit; font-weight: 700; }
        .pair-row .pr-name { max-width: calc(var(--u) * 160); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: calc(var(--fs-xs) * 0.9); }
        .pair-row .pr-price { color: inherit; }
        .pair-row .pr-chg { font-size: calc(var(--fs-xs) * 0.92); }
        .pair-row .cls-dot { width: 6px; height: 6px; min-width: 6px; display: inline-block; }
        .pair-pop .fav-btn {
          border: 1px solid var(--stroke); background: rgba(16,23,34,0.7); color: var(--dim);
          font-size: var(--fs-xs); line-height: 1; padding: calc(var(--u) * 5) calc(var(--u) * 7);
          cursor: pointer; transition: all 0.16s ease;
        }
        .pair-pop .fav-btn:hover { color: var(--amber); border-color: var(--amber); }
        .pair-pop .fav-btn.on { color: var(--amber); border-color: var(--amber); box-shadow: 0 0 8px rgba(220,163,71,0.4); }
        .pair-hint { padding: calc(var(--u) * 5) calc(var(--u) * 9); border-top: 1px solid var(--stroke); font-size: calc(var(--fs-xs) * 0.85); letter-spacing: 0.06em; }
        @media (max-width: 700px) {
          .pair-pop { position: fixed; left: calc(var(--u) * 8); right: calc(var(--u) * 8); top: auto; max-width: none; }
          .pair-trigger .pt-price, .pair-trigger .pt-pup { display: none; }
          .pair-list { max-height: 60vh; }
        }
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
          border: 1px solid var(--cyan); box-shadow: 0 0 30px rgba(88,172,202,0.25);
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
          border-bottom: 1px solid rgba(39,60,83,0.35);
          padding: calc(var(--u) * 7) calc(var(--u) * 14); cursor: pointer;
          color: var(--dim); font-family: "JetBrains Mono", monospace; font-size: var(--fs-s);
        }
        .srch-item .cls-dot { width: 6px; height: 6px; min-width: 6px; display: inline-block; }
        .srch-item .srch-id { color: var(--ink); font-weight: 700; letter-spacing: 0.08em; }
        .srch-item .srch-name { color: var(--dim); font-size: var(--fs-xs); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .srch-item.on { background: rgba(88,172,202,0.12); }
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
        .tick-item:hover { background: rgba(88,172,202,0.08); }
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
          background: rgba(16,23,34,0.8); border: 1px solid var(--stroke); color: var(--dim);
          font-family: "JetBrains Mono", monospace; font-size: var(--fs-xs);
          padding: calc(var(--u) * 5) calc(var(--u) * 8); cursor: pointer; letter-spacing: 0.08em;
        }
        .eco.on { color: var(--amber); border-color: var(--amber); box-shadow: 0 0 10px rgba(220,163,71,0.35); }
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
