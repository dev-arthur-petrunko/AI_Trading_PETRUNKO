// Number / time formatting helpers (locale-driven display).

/** Locale for date rendering; follows the active UI language (uk-UA / en-US). */
let DATE_LOCALE = "uk-UA";
export function setLocale(locale: string) {
  DATE_LOCALE = locale;
}
export function getLocale(): string {
  return DATE_LOCALE;
}

export function fmtPrice(v: number | undefined, sym = "BTC"): string {
  if (v === undefined || !Number.isFinite(v)) return "—";
  const abs = Math.abs(v);
  const digits = abs >= 1000 ? 2 : abs >= 100 ? 2 : abs >= 1 ? 4 : abs >= 0.01 ? 5 : 6;
  void sym;
  return v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtCompact(v: number | undefined): string {
  if (v === undefined || !Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  if (a >= 1e9) return (v / 1e9).toFixed(2) + "B";
  if (a >= 1e6) return (v / 1e6).toFixed(2) + "M";
  if (a >= 1e3) return (v / 1e3).toFixed(1) + "K";
  return v.toFixed(2);
}

/** Adaptive quantity decimals (Exercise D): tiny BTC amounts must not read as zero.
 *  >= 100 -> whole number (DOGE size), otherwise max(2, ceil(-log10(qty)+2)) capped at 6. */
export function fmtQty(v: number | undefined): string {
  if (v === undefined || !Number.isFinite(v)) return "-";
  if (v === 0) return "0";
  if (Math.abs(v) >= 100) return v.toFixed(0);
  const d = Math.max(2, Math.min(6, Math.ceil(-Math.log10(Math.abs(v)) + 2)));
  return v.toFixed(d);
}

/** Adaptive quantity decimals (Exercise D): tiny BTC amounts must not read as zero.
 *  >= 100 -> whole number (DOGE size), otherwise max(2, ceil(-log10(qty)+2)) capped at 6. */
export function fmtPct(v: number | undefined, digits = 2): string {
  if (v === undefined || !Number.isFinite(v)) return "—";
  const s = (v * 100).toFixed(digits);
  return `${v > 0 ? "+" : ""}${s}%`;
}

export function fmtNum(v: number | undefined, digits = 2): string {
  if (v === undefined || !Number.isFinite(v)) return "—";
  return v.toFixed(digits);
}

export function utcClock(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} UTC`;
}

export function hms(t: number): string {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function fmtDate(t: number): string {
  if (!t) return "—";
  return new Date(t).toLocaleDateString(DATE_LOCALE, { month: "short", year: "numeric", timeZone: "UTC" });
}

export function md(t: number): string {
  return new Date(t).toLocaleDateString(DATE_LOCALE, { month: "short", year: "2-digit" });
}

export function monthKey(t: number): string {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export const COLORS = {
  bull: "#19F58A",
  bear: "#FF3B5C",
  cyan: "#2DD4FF",
  amber: "#FFB020",
  ink: "#D8E6F5",
  dim: "#6F8AA8",
  stroke: "#1B3A5C",
} as const;
