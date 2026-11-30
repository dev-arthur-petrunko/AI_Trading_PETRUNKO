"use client";

// AI ENGINE — the place for YOUR AI code (task 4).
//
// Contract and ready-made prompt: docs/AI_DATA.md → “Model prompt” section.
// Analysis material (what already sits in the DB and comes in): same file, “Data format” section.
//
// Replace the BODY of runAI with your own call (fetch to your model / a local
// process / an LLM API). While there is no code — we return null, and the AI
// window honestly shows “engine not connected”.

export type AiInput = {
  symbol: string;
  ts: number;
  price: number | null;
  /** forecast (ensemble) */
  probUp: number;
  probDown: number;
  probFlat: number;
  confidence: number;
  horizonDays: number;
  /** indicators */
  rsi: number | null;
  volAnn: number | null;
  fng: number | null;
  imbalance: number | null;
  funding: number | null;
  oiChange: number | null;
  /** top historical analogs */
  analogs: { label: string; sim: number; r7d: number }[];
  /** accumulated database */
  base: { hourly: number; daily: number; monthly: number; fullDays: number };
  /** latest backtest metrics */
  hitRate: number | null;
  baseline: number | null;
};

export type AiVerdict = {
  verdict: "UP" | "DOWN" | "FLAT";
  /** 0..100 */
  confidence: number;
  /** 1–2 sentences, only from the input numbers */
  summary: string;
  tags: string[];
};

/** Model hookup goes here. null = AI not connected. */
export function runAI(input: AiInput): AiVerdict | null {
  void input;
  // TODO(user): plug in your own AI code. Prompt — in docs/AI_DATA.md.
  return null;
}
