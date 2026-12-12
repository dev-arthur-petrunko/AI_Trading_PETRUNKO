"use client";

import { Style } from "@/components/Style";

/**
 * ARC CARD — orbit satellite card (spec v3 §B2): ~280u × 84u, a coloured
 * accent stripe 3u on the left, caps label + dim sublabel on top, a large
 * mono value on the right, a full-width sparkline at the bottom. The ray starts
 * at the inner edge (§B3).
 */
export function ArcCard({
  id,
  label,
  sub,
  accent,
  value,
  valueTone,
  spark,
  children,
  className = "",
}: {
  id: string;
  label: string;
  sub?: string;
  accent: string;
  value?: React.ReactNode;
  valueTone?: string;
  spark?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  // spec §B7: hovering a card lights its ray in Orbit — plain CustomEvent on window, no shared store
  return (
    <div
      className={`mc-sat ${id} ${className}`}
      id={id}
      style={{ ["--acc" as string]: accent } as React.CSSProperties}
      onPointerEnter={(e) => window.dispatchEvent(new CustomEvent("pt-hover", { detail: { id, on: true, x: e.clientX, y: e.clientY } }))}
      onPointerLeave={() => window.dispatchEvent(new CustomEvent("pt-hover", { detail: { id, on: false } }))}
    >
      <span className="acc" aria-hidden />
      <div className="mc-body">
        <div className="mc-head">
          <span className="mc-lbl mono">{label}</span>
          {sub && <span className="mc-sub mono">{sub}</span>}
          {value !== undefined && (
            <span className="mc-val mono" style={valueTone ? { color: valueTone } : undefined}>
              {value}
            </span>
          )}
        </div>
        {children}
        {spark && <div className="mc-spark">{spark}</div>}
      </div>
      <Style>{`
        .mc-sat {
          position: relative; display: flex; min-width: 0; min-height: calc(var(--u) * 84);
          background: rgba(5,10,18,0.55); border: 1px solid rgba(27,58,92,0.7);
          backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
          transition: transform 0.3s ease, border-radius 0.3s ease, box-shadow 0.25s ease;
          cursor: default;
          /* the card is its own container → @container rules below react to CARD width (was: .panel only) */
          container-type: inline-size;
          container-name: arc;
        }
        .mc-sat .acc { flex: 0 0 calc(var(--u) * 3); background: var(--acc); box-shadow: 0 0 calc(var(--u) * 8) var(--acc); }
        .mc-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: calc(var(--u) * 3);
          padding: calc(var(--u) * 5) calc(var(--u) * 8); }
        .mc-head { display: flex; align-items: baseline; gap: calc(var(--u) * 6); min-width: 0; }
        .mc-lbl { flex: 1 1 auto; min-width: 0; font-size: calc(var(--fs-xs) * 0.78); letter-spacing: 0.12em; color: var(--dim);
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-transform: uppercase; }
        .mc-sub { flex: 0 1 auto; min-width: 0; font-size: calc(var(--fs-xs) * 0.72); color: var(--dim); opacity: 0.75;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-right: auto; }
        .mc-val { flex: 0 0 auto; margin-left: auto; font-size: var(--fs-m); font-weight: 700; font-variant-numeric: tabular-nums;
          white-space: nowrap; color: var(--ink); }
        .mc-spark svg { display: block; width: 100%; height: calc(var(--u) * 18); }
        /* hover: highlights its own card (§B7) — the ray lights up via [data-lit] in Orbit */
        .mc-sat:hover { border-color: var(--acc); box-shadow: 0 0 calc(var(--u) * 14) color-mix(in srgb, var(--acc) 35%, transparent); }
        /* narrow orbit cell: drop the sublabel first, then let the label ellipsize — value always fits */
        @container arc (max-width: 250px) { .mc-sub { display: none; } }
      `}</Style>
    </div>
  );
}
