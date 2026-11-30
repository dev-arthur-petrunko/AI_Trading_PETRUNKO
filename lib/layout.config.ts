/**
 * layout.config.ts — single source of truth for the adaptive modes (Exercise §B).
 *
 * The mode is set as a class on <html> (applyLayoutMode() is called from Shell),
 * CSS thresholds in globals.css mirror the same numbers via @media —
 * keep them in sync with BP below.
 *
 *  XL «Orbit»  — width ≥1500 and width/height ≥1.45
 *  L  «Compact» — 1100–1499
 *  M  «Tablet» — 700–1099 or portrait
 *  S  «Phone»  — <700 (9:16 format)
 */
export type LayoutMode = "xl" | "l" | "m" | "s";

export const BP = {
  /** L: below this width — tablet */
  wide: 1100,
  /** XL: below this width — compact orbit */
  big: 1500,
  /** phone: below — vertical 9:16 column */
  phone: 700,
  /** XL also requires a wide screen */
  wideAspect: 1.45,
  /** ultra-wide: side columns grow */
  ultraAspect: 2.2,
} as const;

export function pickMode(w: number, h: number): LayoutMode {
  if (w < BP.phone) return "s";
  if (h >= w) return "m"; // portrait >=700 is mode M in CSS — keep JS in sync
  if (w >= BP.big && w / Math.max(1, h) >= BP.wideAspect) return "xl";
  if (w >= BP.wide) return "l";
  return "m";
}

/** Mode class on <html>; returns the previous one (for comparison). */
export function applyLayoutMode(): LayoutMode | null {
  if (typeof document === "undefined") return null;
  const root = document.documentElement;
  const prev = (root.dataset.mode as LayoutMode | undefined) ?? null;
  const next = pickMode(window.innerWidth, window.innerHeight);
  if (prev !== next) {
    root.dataset.mode = next;
    root.classList.remove("mode-xl", "mode-l", "mode-m", "mode-s");
    root.classList.add(`mode-${next}`);
  }
  return prev;
}
