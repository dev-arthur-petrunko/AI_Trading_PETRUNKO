"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Style } from "@/components/Style";
import { useStore } from "@/lib/store";
import type { ForecastBrief, Analog } from "@/lib/types";
import { fmtPct } from "@/lib/format";

/**
 * NEURAL SPHERE (Three.js) — a dark volume with a thin glowing net (spec v3 §B1):
 *  - N=2200 points (golden spiral) + GEODESIC NET: every point connects to the
 *    3 nearest on the sphere → globe graticule, no long “hedgehog” chords;
 *  - additive lines, depth fade in the shader:
 *    alpha *= 0.35 + 0.65·facing (the back half is dimmer → volume);
 *  - fresnel rim: the contour glows brighter than the centre;
 *  - dark fill #06101c (0.85) inside — the sphere reads as a body, not lines;
 *  - colour by latitude through HSL: top #58ACCA, bottom #DCA347, equator #0B2540;
 *  - analog nodes (≤50): pulse, bigger the more similar; sparks (30) run along the
 *    net edges; top-3 callouts (Dec 2024 · 68% · +2.3%);
 *  - the core in the centre is ALWAYS visible (depthTest: false), colour by direction;
 *  - core PUBLISHES readings out: event `aps-out` → AI Metrics;
 *  - eco / prefers-reduced-motion → simplified mode.
 */

type Api = {
  setForecast: (f: ForecastBrief | null) => void;
  burst: () => void;
  dispose: () => void;
};

const DIR_UP = new THREE.Color("#45B584");
const DIR_DOWN = new THREE.Color("#D05D6C");
const DIR_FLAT = new THREE.Color("#58ACCA");
const AMBER = new THREE.Color("#DCA347");

/** Gimbal notches: every 5°, long ones every 30°.
 *  Rounding to 0.01 — Math.cos yields a different last bit in Node vs the browser,
 *  which made React hydration complain about x1 mismatch and remount the page. */
const R2 = (n: number) => Math.round(n * 100) / 100;
const DIAL_TICKS = Array.from({ length: 72 }, (_, i) => {
  const a = (i * 5 * Math.PI) / 180;
  const long = i % 18 === 0;
  const mid = i % 6 === 0;
  const r0 = long ? 85 : mid ? 90 : 93;
  return (
    <line
      key={i}
      x1={R2(100 + Math.cos(a) * r0)}
      y1={R2(100 + Math.sin(a) * r0)}
      x2={R2(100 + Math.cos(a) * 97)}
      y2={R2(100 + Math.sin(a) * 97)}
      stroke="rgba(88,172,202,0.65)"
      strokeWidth={long ? 1.6 : 0.7}
    />
  );
});
const DIAL_LABELS: [string, number, number][] = [
  ["0", 100, 12],
  ["90", 188, 103],
  ["180", 100, 194],
  ["270", 12, 103],
];

function glowTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.4, "rgba(255,255,255,0.45)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function dirOf(a: Analog | null | undefined, f: ForecastBrief | null): "up" | "down" | "flat" {
  if (!a) return "flat";
  const h = f?.horizonDays ?? 7;
  const r = h >= 30 ? a.r30d : h >= 7 ? a.r7d : a.r1d;
  if (!Number.isFinite(r) || Math.abs(r) < 0.005) return "flat";
  return r > 0 ? "up" : "down";
}

/** Colour by latitude through HSL (the wheel), not an RGB mix (spec §B1): no beige-grey.
 *  t: 0 — bottom (amber), 0.5 — equator (dark blue), 1 — top (cyan). */
const latColor = (() => {
  const c = new THREE.Color();
  return (t: number): THREE.Color => {
    let h: number, s: number, l: number;
    if (t < 0.5) {
      const k = t * 2;
      h = (36 + (213 - 36) * k) / 360; // amber → dark blue through the wheel
      s = 0.68 + (0.55 - 0.68) * k;    // matte: ~45% less saturation (was 1 → 0.74)
      l = 0.56 + (0.14 - 0.56) * k;
    } else {
      const k = (t - 0.5) * 2;
      h = (213 + (195 - 213) * k) / 360; // dark blue → cyan
      s = 0.55 + (0.52 - 0.55) * k;
      l = 0.14 + (0.57 - 0.14) * k;
    }
    c.setHSL(h, s, l);
    return c;
  };
})();

export function NeuralSphere() {
  const mountRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const calloutRefs = useRef<(HTMLDivElement | null)[]>([null, null, null]);
  const apiRef = useRef<Api | null>(null);
  const fRef = useRef<ForecastBrief | null>(null);
  const lastEventId = useRef(0);

  const { forecast, events, eco, reduced, symbol, swapKey, t } = useStore();
  const simple = eco || reduced;

  // ---- scene lifecycle ----------------------------------------------------
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let w = mount.clientWidth || 600;
    let h = mount.clientHeight || 400;

    const renderer = new THREE.WebGLRenderer({ antialias: !simple, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, simple ? 1.25 : 2));
    renderer.setSize(w, h);
    renderer.domElement.style.position = "absolute";
    renderer.domElement.style.inset = "0";
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
    // z=3.0: the ball (r≈1.05 with glow) projects to ~0.85 of the canvas half —
    // at z=2.6 the contour sat at 0.984 and the fresnel rim was sliced by the
    // square canvas edge ("the sphere is cut into a square").
    camera.position.set(0, 0, 3.0);

    const parallax = new THREE.Group(); // mouse tilt
    const spin = new THREE.Group(); // 0.05 rev/s
    parallax.add(spin);
    scene.add(parallax);

    const tex = glowTexture();
    const disposables: { dispose: () => void }[] = [];

    // ---------- geodesic net (spec §B1: 3 nearest neighbours, no hedgehog chords) ----------
    const N = simple ? 1400 : 2200;
    const GA = Math.PI * (3 - Math.sqrt(5));

    const pPos = new Float32Array(N * 3);
    const pCol = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2; // golden spiral
      const rr = Math.sqrt(Math.max(0, 1 - y * y));
      const th = GA * i;
      const rad = 1.0 + (Math.random() - 0.5) * 0.03;
      const x = Math.cos(th) * rr * rad;
      const z = Math.sin(th) * rr * rad;
      pPos[i * 3] = x;
      pPos[i * 3 + 1] = y * rad;
      pPos[i * 3 + 2] = z;
      // colour by latitude HSL: bottom amber → equator dark blue → top cyan,
      // slight brightness scatter, no “white porridge” (Normal is not needed — additive below)
      const t = (y + 1) / 2;
      const c = latColor(t);
      const intensity = (0.55 + 0.45 * Math.abs(t - 0.5) * 2) * (0.72 + Math.random() * 0.28);
      pCol[i * 3] = c.r * intensity;
      pCol[i * 3 + 1] = c.g * intensity;
      pCol[i * 3 + 2] = c.b * intensity;
    }

    // 3 nearest neighbours of each point → geodesic net edges (globe graticule)
    const K = 3;
    const seenEdge = new Set<number>();
    const edgePairs: number[] = [];
    const nb = new Int32Array(K);
    const nd = new Float64Array(K).fill(Infinity);
    for (let i = 0; i < N; i++) {
      nb.fill(-1);
      nd.fill(Infinity);
      const ix = pPos[i * 3], iy = pPos[i * 3 + 1], iz = pPos[i * 3 + 2];
      for (let j = 0; j < N; j++) {
        if (i === j) continue;
        const dx = ix - pPos[j * 3], dy = iy - pPos[j * 3 + 1], dz = iz - pPos[j * 3 + 2];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= nd[K - 1]) continue;
        let k = K - 1;
        while (k > 0 && d2 < nd[k - 1]) { nd[k] = nd[k - 1]; nb[k] = nb[k - 1]; k--; }
        nd[k] = d2;
        nb[k] = j;
      }
      for (let k = 0; k < K; k++) {
        const j = nb[k];
        if (j < 0) continue;
        const key = i < j ? i * 100000 + j : j * 100000 + i;
        if (seenEdge.has(key)) continue;
        seenEdge.add(key);
        edgePairs.push(i, j);
      }
    }
    const edgeCount = edgePairs.length / 2;

    const wirePos = new Float32Array(edgePairs.length * 3);
    const wireCol = new Float32Array(edgePairs.length * 3);
    for (let e = 0; e < edgeCount; e++) {
      const a = edgePairs[e * 2], b = edgePairs[e * 2 + 1];
      for (let v = 0; v < 2; v++) {
        const s = (v === 0 ? a : b) * 3;
        const d = (e * 2 + v) * 3;
        wirePos[d] = pPos[s]; wirePos[d + 1] = pPos[s + 1]; wirePos[d + 2] = pPos[s + 2];
        wireCol[d] = pCol[s]; wireCol[d + 1] = pCol[s + 1]; wireCol[d + 2] = pCol[s + 2];
      }
    }

    // lines: AdditiveBlending + depth fade in the shader (spec §B1):
    // alpha *= 0.35 + 0.65·facing — the back half is dimmer, reads as volume
    const wireUniforms = { uOpacity: { value: 0 } };
    const wireMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: wireUniforms,
      vertexShader: `
        attribute vec3 aColor;
        varying vec3 vColor;
        varying float vFacing;
        void main() {
          vColor = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec3 n = normalize(normalMatrix * normalize(position));
          vec3 v = normalize(-mv.xyz);
          vFacing = max(dot(n, v), 0.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vFacing;
        void main() {
          float a = uOpacity * (0.35 + 0.65 * vFacing);
          gl_FragColor = vec4(vColor, a);
        }
      `,
    });
    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute("position", new THREE.BufferAttribute(wirePos, 3));
    wireGeo.setAttribute("aColor", new THREE.BufferAttribute(wireCol, 3));
    const wire = new THREE.LineSegments(wireGeo, wireMat);
    wire.renderOrder = 0;
    spin.add(wire);
    disposables.push(wireGeo, wireMat);

    // dark fill inside — the sphere reads as a volumetric body, not a set of lines
    const fillMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#06101c"),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const fillBall = new THREE.Mesh(new THREE.SphereGeometry(0.985, 48, 32), fillMat);
    fillBall.renderOrder = -2;
    spin.add(fillBall);
    disposables.push(fillBall.geometry, fillMat);

    // fresnel rim: thin glow along the contour (edge brighter than centre)
    const rimUniforms = { uOpacity: { value: 0 }, uColor: { value: new THREE.Color("#58ACCA") } };
    const rimMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      uniforms: rimUniforms,
      vertexShader: `
        varying float vFacing;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec3 n = normalize(normalMatrix * normal);
          vec3 v = normalize(-mv.xyz);
          vFacing = max(dot(n, v), 0.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying float vFacing;
        void main() {
          float rim = pow(1.0 - vFacing, 3.0);
          gl_FragColor = vec4(uColor, rim * uOpacity);
        }
      `,
    });
    const rim = new THREE.Mesh(new THREE.SphereGeometry(1.06, 48, 32), rimMat);
    rim.renderOrder = -1;
    spin.add(rim);
    disposables.push(rim.geometry, rimMat);

    // small vertex points for the net (dimmed, additive)
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute("position", new THREE.BufferAttribute(pPos.slice(), 3));
    ptsGeo.setAttribute("color", new THREE.BufferAttribute(pCol.slice(), 3));
    const ptsMat = new THREE.PointsMaterial({
      size: simple ? 0.02 : 0.014,
      map: tex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      opacity: 0,
      sizeAttenuation: true,
    });
    const pts = new THREE.Points(ptsGeo, ptsMat);
    pts.renderOrder = 1;
    spin.add(pts);
    disposables.push(ptsGeo, ptsMat);

    // sparks running along the net edges (30; off in ECO)
    const SP = simple ? 0 : 30;
    let sparkPts: THREE.Points | null = null;
    const sparkPos = SP ? new Float32Array(SP * 3) : null;
    const sparkEdge = new Int32Array(SP);
    const sparkT = new Float32Array(SP);
    const sparkSpd = new Float32Array(SP);
    if (SP && sparkPos) {
      for (let i = 0; i < SP; i++) {
        sparkEdge[i] = Math.floor(Math.random() * edgeCount);
        sparkT[i] = Math.random();
        sparkSpd[i] = 0.7 + Math.random() * 0.9; // fraction of an edge per second
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
      const sm = new THREE.PointsMaterial({
        size: 0.032,
        map: tex,
        color: 0x88cadd,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      });
      sparkPts = new THREE.Points(sg, sm);
      sparkPts.renderOrder = 4;
      spin.add(sparkPts);
      disposables.push(sg, sm);
    }

    // ---------- core: ALWAYS visible (depthTest: false → drawn on top) ----------
    const coreMat = new THREE.MeshBasicMaterial({
      color: DIR_FLAT.clone(),
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 24), coreMat);
    core.renderOrder = 8;
    spin.add(core);
    disposables.push(core.geometry, coreMat);

    const glowMat = new THREE.SpriteMaterial({
      map: tex,
      color: DIR_FLAT.clone(),
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.setScalar(0.7);
    glow.renderOrder = 8;
    spin.add(glow);
    disposables.push(glowMat);

    // ---------- gimbal rings ----------
    const rings: THREE.Group[] = [];
    /** Screen-space EDGE FADE: geometry dissolves before the SQUARE canvas edge.
     *  The rings (r 1.3/1.44/1.58 + perspective near-magnification) inevitably run
     *  past the canvas box — without this fade they were hard-sliced by it
     *  ("the sphere is cut into a square"). alpha *= 1 − smoothstep(0.86→0.99, |ndc|). */
    const edgeFadeMat = (color: THREE.Color | number, opacity: number, vertexColors = false) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(color as THREE.ColorRepresentation) },
          uOpacity: { value: opacity },
        },
        vertexShader: `
          ${vertexColors ? "attribute vec3 color;" : ""}
          varying vec2 vNdc;
          varying vec3 vCol;
          void main() {
            ${vertexColors ? "vCol = color;" : "vCol = vec3(1.0);"}
            vec4 cp = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            vNdc = cp.xy / cp.w;
            gl_Position = cp;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vNdc;
          varying vec3 vCol;
          void main() {
            float f = max(abs(vNdc.x), abs(vNdc.y));
            float edge = 1.0 - smoothstep(0.86, 0.99, f);
            gl_FragColor = vec4(uColor * vCol, uOpacity * edge);
          }
        `,
      });
    const ringSpecs = [
      { r: 1.3, tube: 0.006, rx: 0.35, ry: 0, speed: 0.22, ticks: 48 },
      { r: 1.44, tube: 0.005, rx: -0.9, ry: 0.5, speed: -0.16, ticks: 0 },
      { r: 1.58, tube: 0.004, rx: 1.5, ry: -0.3, speed: 0.1, ticks: 24 },
    ];
    for (const s of ringSpecs) {
      const g = new THREE.Group();
      const mat = edgeFadeMat(DIR_FLAT, 0.3);
      const torus = new THREE.Mesh(new THREE.TorusGeometry(s.r, s.tube, 6, 128), mat);
      g.add(torus);
      disposables.push(torus.geometry, mat);
      if (s.ticks && !simple) {
        const tpts: number[] = [];
        for (let i = 0; i < s.ticks; i++) {
          const a = (i / s.ticks) * Math.PI * 2;
          const long = i % 6 === 0;
          const r1 = s.r + (long ? 0.035 : 0.018);
          tpts.push(Math.cos(a) * s.r, Math.sin(a) * s.r, 0, Math.cos(a) * r1, Math.sin(a) * r1, 0);
        }
        const tg = new THREE.BufferGeometry();
        tg.setAttribute("position", new THREE.Float32BufferAttribute(tpts, 3));
        const tm = edgeFadeMat(0x58acca, 0.4);
        g.add(new THREE.LineSegments(tg, tm));
        disposables.push(tg, tm);
      }
      g.rotation.set(s.rx, s.ry, 0);
      parallax.add(g);
      rings.push(g);
      (g as any).__speed = s.speed;
    }

    // ---------- analog NODES + spokes + callouts (rebuilt on forecast) ----------
    let analogObj: THREE.Points | null = null;
    let spokeObj: THREE.LineSegments | null = null;
    let chordObj: THREE.LineSegments | null = null;
    let calloutObj: THREE.LineSegments | null = null;
    type Callout = { el: HTMLDivElement | null; pos: THREE.Vector3; color: THREE.Color; text: string };
    let callouts: Callout[] = [];

    const disposeAnalog = () => {
      for (const o of [analogObj, spokeObj, chordObj, calloutObj]) {
        if (!o) continue;
        spin.remove(o);
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
      analogObj = spokeObj = chordObj = calloutObj = null;
      for (const c of callouts) if (c.el) { c.el.style.opacity = "0"; }
      callouts = [];
    };

    let coreColorTarget = DIR_FLAT.clone();
    let glowTarget = 0.8;
    let coreOpacityTarget = 0.5;

    // uniform for analog nodes (pulse, point size in pixels)
    const nodeUniforms = {
      uTime: { value: 0 },
      uPulse: { value: simple ? 0 : 1 },
      uOpacity: { value: 0 },
      uScale: { value: 1 },
      uMap: { value: tex },
    };
    const nodeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: nodeUniforms,
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPulse;
        uniform float uScale;
        varying vec3 vColor;
        void main() {
          vColor = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float pulse = 1.0 + uPulse * 0.3 * sin(uTime * 2.4 + aPhase);
          gl_PointSize = aSize * pulse * uScale / max(0.1, -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uOpacity;
        varying vec3 vColor;
        void main() {
          vec4 t = texture2D(uMap, gl_PointCoord);
          gl_FragColor = vec4(vColor, t.a * uOpacity);
        }
      `,
    });

    const buildAnalogs = (f: ForecastBrief | null) => {
      disposeAnalog();
      const list = ((f?.analogs ?? []) as Analog[]).slice(0, 50);
      if (!list.length) return;

      const count = list.length;
      const pos = new Float32Array(count * 3);
      const ncol = new Float32Array(count * 3);
      const nsize = new Float32Array(count);
      const nphase = new Float32Array(count);
      const linePts: number[] = [];
      const lineCol: number[] = [];
      const nodeDirs: THREE.Vector3[] = [];

      list.forEach((a, i) => {
        const dir = dirOf(a, f);
        const base = Math.acos(1 - (2 * (i + 0.5)) / count);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const v = new THREE.Vector3(
          Math.sin(base) * Math.cos(theta),
          Math.cos(base),
          Math.sin(base) * Math.sin(theta),
        );
        // pull toward the pole of the outcome (UP → north, DOWN → south)
        v.y += dir === "up" ? 0.5 : dir === "down" ? -0.5 : 0;
        v.normalize().multiplyScalar(1.05);
        pos[i * 3] = v.x;
        pos[i * 3 + 1] = v.y;
        pos[i * 3 + 2] = v.z;
        nodeDirs.push(v.clone().normalize());

        const c = dir === "up" ? DIR_UP : dir === "down" ? DIR_DOWN : DIR_FLAT;
        const boost = 0.55 + a.sim * 0.45;
        ncol[i * 3] = c.r * boost;
        ncol[i * 3 + 1] = c.g * boost;
        ncol[i * 3 + 2] = c.b * boost;
        // the node is BIGGER the more similar the analog (spec §B1)
        nsize[i] = 0.032 + a.sim * 0.05;
        nphase[i] = Math.random() * Math.PI * 2;

        linePts.push(0, 0, 0, v.x, v.y, v.z);
        const dim = 0.12 + a.sim * 0.55;
        lineCol.push(c.r * dim * 0.5, c.g * dim * 0.5, c.b * dim * 0.5, c.r * dim, c.g * dim, c.b * dim);
      });

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aColor", new THREE.BufferAttribute(ncol, 3));
      geo.setAttribute("aSize", new THREE.BufferAttribute(nsize, 1));
      geo.setAttribute("aPhase", new THREE.BufferAttribute(nphase, 1));
      analogObj = new THREE.Points(geo, nodeMat);
      analogObj.renderOrder = 3;
      analogObj.userData.analogs = list;
      spin.add(analogObj);

      const lgeo = new THREE.BufferGeometry();
      lgeo.setAttribute("position", new THREE.Float32BufferAttribute(linePts, 3));
      lgeo.setAttribute("color", new THREE.Float32BufferAttribute(lineCol, 3));
      spokeObj = new THREE.LineSegments(
        lgeo,
        new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.NormalBlending, depthWrite: false }),
      );
      spokeObj.renderOrder = 2;
      spin.add(spokeObj);

      // chords: nearest-in-time analogs of the same sign (semantics, not a hedgehog)
      const chords: number[] = [];
      const chordCol: number[] = [];
      let made = 0;
      for (let i = 0; i < count && made < 18; i++) {
        let best = -1;
        let bestD = Infinity;
        const di = dirOf(list[i], f);
        for (let j = i + 1; j < count; j++) {
          if (dirOf(list[j], f) !== di) continue;
          const d = Math.abs(list[j].t - list[i].t);
          if (d < bestD) {
            bestD = d;
            best = j;
          }
        }
        if (best >= 0) {
          chords.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], pos[best * 3], pos[best * 3 + 1], pos[best * 3 + 2]);
          const c = di === "up" ? DIR_UP : di === "down" ? DIR_DOWN : DIR_FLAT;
          const sim = Math.min(list[i].sim, list[best].sim);
          chordCol.push(c.r * 0.1, c.g * 0.1, c.b * 0.1, c.r * sim * 0.5, c.g * sim * 0.5, c.b * sim * 0.5);
          made++;
        }
      }
      if (chords.length) {
        const cg = new THREE.BufferGeometry();
        cg.setAttribute("position", new THREE.Float32BufferAttribute(chords, 3));
        cg.setAttribute("color", new THREE.Float32BufferAttribute(chordCol, 3));
        chordObj = new THREE.LineSegments(
          cg,
          new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, blending: THREE.NormalBlending, depthWrite: false }),
        );
        chordObj.renderOrder = 2;
        spin.add(chordObj);
      }

      // top-3 analog callouts (spec §B1): line outward + HUD label
      const top3 = list
        .map((a, i) => ({ a, i }))
        .sort((x, y) => y.a.sim - x.a.sim)
        .slice(0, 3);
      const coPts: number[] = [];
      const coCol: number[] = [];
      const co: Callout[] = [];
      for (const { a, i } of top3) {
        const dir = dirOf(a, f);
        const c = (dir === "up" ? DIR_UP : dir === "down" ? DIR_DOWN : DIR_FLAT).clone();
        const from = new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
        const to = nodeDirs[i].clone().multiplyScalar(1.52);
        coPts.push(from.x, from.y, from.z, to.x, to.y, to.z);
        coCol.push(c.r * 0.5, c.g * 0.5, c.b * 0.5, c.r, c.g, c.b);
        const r = f!.horizonDays >= 30 ? a.r30d : f!.horizonDays >= 7 ? a.r7d : a.r1d;
        co.push({
          el: calloutRefs.current[co.length] ?? null,
          pos: to,
          color: c,
          text: `${a.label} · ${(a.sim * 100) | 0}% · ${fmtPct(r, 1)}`,
        });
      }
      if (coPts.length) {
        const cog = new THREE.BufferGeometry();
        cog.setAttribute("position", new THREE.Float32BufferAttribute(coPts, 3));
        cog.setAttribute("color", new THREE.Float32BufferAttribute(coCol, 3));
        // edge-fade too: the leader runs to 1.52·dir, past the canvas box
        calloutObj = new THREE.LineSegments(cog, edgeFadeMat(0xffffff, 0.55, true));
        calloutObj.renderOrder = 2;
        spin.add(calloutObj);
      }
      callouts = co;
      for (const c of callouts) {
        if (!c.el) continue;
        c.el.textContent = c.text;
        c.el.style.color = `#${c.color.getHexString()}`;
        c.el.style.opacity = "0";
      }
    };

    const setForecast = (f: ForecastBrief | null) => {
      buildAnalogs(f);
      if (f) {
        const upBias = f.probUp >= f.probDown;
        coreColorTarget = f.clearEdge ? (upBias ? DIR_UP : DIR_DOWN) : AMBER.clone();
        glowTarget = 0.35 + f.confidence * 0.5;
        coreOpacityTarget = 0.25 + f.confidence * 0.5;
      } else {
        coreColorTarget = AMBER.clone();
        glowTarget = 0.4;
        coreOpacityTarget = 0.28;
      }
    };
    setForecast(fRef.current);

    // ---------- burst particles ----------
    const P = simple ? 0 : 36;
    let burstPts: THREE.Points | null = null;
    const dirs: THREE.Vector3[] = [];
    const lives: number[] = [];
    if (P) {
      const bp = new Float32Array(P * 3);
      const bg = new THREE.BufferGeometry();
      bg.setAttribute("position", new THREE.BufferAttribute(bp, 3));
      const bm = new THREE.PointsMaterial({
        size: 0.05,
        map: tex,
        color: 0x58acca,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      burstPts = new THREE.Points(bg, bm);
      burstPts.renderOrder = 9;
      scene.add(burstPts);
      disposables.push(bg, bm);
      for (let i = 0; i < P; i++) {
        dirs.push(new THREE.Vector3());
        lives.push(2); // >1 = inactive
      }
    }

    const burst = () => {
      if (!burstPts) return;
      let launched = 0;
      for (let i = 0; i < P && launched < 14; i++) {
        if (lives[i] <= 1) continue;
        const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(2.8);
        dirs[i].copy(v);
        lives[i] = 0;
        launched++;
      }
    };

    // ---------- mouse / raycast ----------
    const ndc = new THREE.Vector2(0, 0);
    let pointerInside = false;
    const onMove = (e: PointerEvent) => {
      const r = mount.getBoundingClientRect();
      ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      ndc.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
      pointerInside = true;
    };
    const onLeave = () => {
      pointerInside = false;
      ndc.set(0, 0);
      if (tipRef.current) tipRef.current.style.opacity = "0";
    };
    mount.addEventListener("pointermove", onMove);
    mount.addEventListener("pointerleave", onLeave);

    // ---------- spec §B7: a hovered card turns the sphere gently towards it ----------
    // soft bias (±0.25 rad) blended into the parallax target with the same 0.05 easing;
    // off in eco/reduced (simple) — there only the ray highlight (Orbit) reacts.
    let hoverYaw = 0, hoverPitch = 0, hoverYawCur = 0, hoverPitchCur = 0;
    const onHoverCard = (e: Event) => {
      const d = (e as CustomEvent).detail as { id?: string; on?: boolean; x?: number; y?: number };
      if (!d?.on || simple || d.x === undefined || d.y === undefined) {
        hoverYaw = 0; hoverPitch = 0;
        return;
      }
      const r = mount.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = Math.max(-1, Math.min(1, (d.x - cx) / ((r.width / 2) || 1)));
      const dy = Math.max(-1, Math.min(1, (d.y - cy) / ((r.height / 2) || 1)));
      // direction from the sphere centre toward the pointer → tilt targets (sign = parallax's)
      hoverYaw = dx * 0.25;
      hoverPitch = dy * 0.25;
    };
    window.addEventListener("pt-hover", onHoverCard);

    const ray = new THREE.Raycaster();
    ray.params.Points = { threshold: 0.07 } as any;

    // ---------- resize ----------
    const wrap = mount.parentElement as HTMLElement | null;
    const resize = () => {
      // sphere circle: D = min(W,H)·0.9 with slack for the UP/DOWN/text labels
      if (wrap) {
        const W = wrap.clientWidth || 600;
        const H = wrap.clientHeight || 400;
        const D = Math.max(150, Math.min(Math.min(W, H) * 0.9, H - 168));
        wrap.style.setProperty("--D", `${Math.round(D)}px`);
      }
      w = mount.clientWidth || 600;
      h = mount.clientHeight || 400;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      // world point size → physical pixels (device px)
      nodeUniforms.uScale.value = renderer.domElement.height / (2 * Math.tan((45 * Math.PI) / 360));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap ?? mount);

    // ---------- core → AI Metrics publication (data flow: sphere → metrics) ----------
    const publish = () => {
      const f = fRef.current;
      if (!f) return;
      const conf = Math.round(f.confidence * 100);
      const label = `P↑ ${(f.probUp * 100) | 0}% · conf ${conf}%`;
      window.dispatchEvent(
        new CustomEvent("aps-out", {
          detail: {
            label,
            probUp: f.probUp,
            confidence: f.confidence,
            analogs: f.count,
            horizon: f.horizonDays,
            at: Date.now(),
          },
        }),
      );
      burst(); // core flashes when it publishes
    };
    void publish;

    // ---------- loop ----------
    let raf = 0;
    let rotY = 0;
    const t0 = performance.now();
    let prev = t0;
    const tmpV = new THREE.Vector3();
    const camDir = new THREE.Vector3();

    const loop = () => {
      raf = requestAnimationFrame(loop);
      const now = performance.now();
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const elapsed = (now - t0) / 1000;

      // intro assembly: net "winds up" from a point
      const introP = simple ? 1 : Math.min(1, elapsed / 1.4);
      const ease = 1 - Math.pow(1 - introP, 3);
      ptsMat.opacity = 0.5 * ease;
      wireUniforms.uOpacity.value = 0.18 * ease;
      rimUniforms.uOpacity.value = 0.6 * ease;
      nodeUniforms.uOpacity.value = ease;
      nodeUniforms.uTime.value = elapsed;
      spin.scale.setScalar(0.06 + 0.94 * ease);

      // autorotation 0.05 rev/s
      const speed = (simple ? 0.16 : Math.PI * 2 * 0.05) * dt;
      rotY += speed;
      // spec §B7: hovered card pulls the sphere gently (bias eases to 0 on pt-hover off)
      hoverYawCur += (hoverYaw - hoverYawCur) * 0.05;
      hoverPitchCur += (hoverPitch - hoverPitchCur) * 0.05;
      parallax.rotation.y += ((pointerInside ? ndc.x * 0.45 : 0) + hoverYawCur - parallax.rotation.y) * 0.05;
      parallax.rotation.x += ((pointerInside ? -ndc.y * 0.3 : 0) + hoverPitchCur - parallax.rotation.x) * 0.05;
      spin.rotation.y = rotY;

      // core heartbeat ~1 Hz + colour/brightness easing (always on top — depthTest:false)
      const beat = 1 + Math.sin(elapsed * Math.PI * 2) * 0.09;
      core.scale.setScalar(beat * (0.85 + (fRef.current?.confidence ?? 0.3) * 0.5));
      glow.scale.setScalar(glowTarget * beat * (1 + (fRef.current?.confidence ?? 0.3) * 0.3));
      coreMat.color.lerp(coreColorTarget, 0.05);
      glowMat.color.lerp(coreColorTarget, 0.05);
      coreMat.opacity += (coreOpacityTarget * (0.75 + 0.25 * Math.sin(elapsed * Math.PI * 2)) - coreMat.opacity) * 0.08;
      glowMat.opacity += (glowTarget * 0.7 - glowMat.opacity) * 0.08;

      // rings counter-rotate
      for (const g of rings) g.rotation.z += (g as any).__speed * dt;

      // sparks run along the geodesic net edges
      if (sparkPts && sparkPos) {
        for (let i = 0; i < SP; i++) {
          sparkT[i] += dt * sparkSpd[i];
          if (sparkT[i] >= 1) {
            sparkT[i] = 0;
            sparkEdge[i] = Math.floor(Math.random() * edgeCount);
          }
          const e = sparkEdge[i];
          const a = edgePairs[e * 2] * 3, b = edgePairs[e * 2 + 1] * 3;
          const k = sparkT[i];
          sparkPos[i * 3] = pPos[a] + (pPos[b] - pPos[a]) * k;
          sparkPos[i * 3 + 1] = pPos[a + 1] + (pPos[b + 1] - pPos[a + 1]) * k;
          sparkPos[i * 3 + 2] = pPos[a + 2] + (pPos[b + 2] - pPos[a + 2]) * k;
        }
        (sparkPts.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
      }

      // burst particles fly to the core
      if (burstPts) {
        const posAttr = burstPts.geometry.getAttribute("position") as THREE.BufferAttribute;
        let anyActive = false;
        for (let i = 0; i < P; i++) {
          if (lives[i] > 1) continue;
          anyActive = true;
          lives[i] += dt / 1.1;
          const pr = Math.min(1, lives[i]);
          const e = 1 - Math.pow(1 - pr, 3);
          const r = (1 - e) * 1;
          posAttr.setXYZ(i, dirs[i].x * r * 0.6, dirs[i].y * r * 0.6, dirs[i].z * r * 0.6);
          if (pr >= 1) lives[i] = 2;
        }
        if (anyActive) {
          posAttr.needsUpdate = true;
          (burstPts.material as THREE.PointsMaterial).opacity = 0.9;
        } else {
          (burstPts.material as THREE.PointsMaterial).opacity *= 0.9;
        }
      }

      // hover tooltip on analog nodes
      if (pointerInside && analogObj && tipRef.current) {
        ray.setFromCamera(ndc, camera);
        const hits = ray.intersectObject(analogObj, false);
        if (hits.length) {
          const i = hits[0].index ?? 0;
          const a = (analogObj.userData.analogs as Analog[])[i];
          const f = fRef.current;
          if (a && f) {
            const hh = f.horizonDays;
            const r = hh >= 30 ? a.r30d : hh >= 7 ? a.r7d : a.r1d;
            tipRef.current.innerHTML =
              `<b>${a.label}</b><br/>${t("tl.sim")} ${(a.sim * 100).toFixed(0)}%<br/>` +
              `${t("sph.through", { n: hh })} <span style="color:${r >= 0 ? "#45B584" : "#D05D6C"}">${fmtPct(r, 1)}</span>`;
            const v = hits[0].point.clone().project(camera);
            const x = (v.x * 0.5 + 0.5) * w;
            const y = (-v.y * 0.5 + 0.5) * h;
            tipRef.current.style.transform = `translate(${Math.round(x + 12)}px, ${Math.round(y - 8)}px)`;
            tipRef.current.style.opacity = "1";
          }
        } else {
          tipRef.current.style.opacity = "0";
        }
      }

      // top-3 callouts: project the line end to screen, hide behind the sphere
      if (callouts.length) {
        camera.getWorldDirection(camDir);
        for (const c of callouts) {
          if (!c.el) continue;
          tmpV.copy(c.pos).applyMatrix4(spin.matrixWorld);
          const facing = tmpV.clone().normalize().dot(camDirNegate(camDir, camera));
          const p = tmpV.project(camera);
          const x = (p.x * 0.5 + 0.5) * w;
          const y = (-p.y * 0.5 + 0.5) * h;
          c.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
          c.el.classList.toggle("flip", x > w * 0.62);
          const visible = facing > 0.12 && p.z < 1;
          c.el.style.opacity = visible ? "1" : "0";
        }
      }

      renderer.render(scene, camera);
    };
    loop();

    const api: Api = {
      setForecast,
      burst,
      dispose: () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        mount.removeEventListener("pointermove", onMove);
        mount.removeEventListener("pointerleave", onLeave);
        window.removeEventListener("pt-hover", onHoverCard);
        disposeAnalog();
        for (const d of disposables) d.dispose();
        tex.dispose();
        for (const g of rings) {
          g.traverse((o: any) => {
            o.geometry?.dispose?.();
            o.material?.dispose?.();
          });
        }
        renderer.dispose();
        renderer.domElement.remove();
      },
    };
    apiRef.current = api;

    return () => {
      api.dispose();
      apiRef.current = null;
    };
  }, [simple]);

  // forecast → sphere visuals
  useEffect(() => {
    fRef.current = forecast;
    apiRef.current?.setForecast(forecast);
  }, [forecast]);

  // core → AI Metrics: publish readings now and every 8s (data flow sphere → metrics)
  useEffect(() => {
    const pub = () => apiRef.current && window.dispatchEvent(new CustomEvent("aps-ping"));
    pub();
    const iv = setInterval(() => {
      const evt = new CustomEvent("aps-out", {
        detail: (() => {
          const f = fRef.current;
          if (!f) return { label: t("ag.analyzing"), at: Date.now() };
          return {
            label: `P↑ ${(f.probUp * 100) | 0}% · conf ${Math.round(f.confidence * 100)}%`,
            probUp: f.probUp,
            confidence: f.confidence,
            analogs: f.count,
            horizon: f.horizonDays,
            at: Date.now(),
          };
        })(),
      });
      window.dispatchEvent(evt);
      apiRef.current?.burst();
    }, 8000);
    return () => clearInterval(iv);
  }, [symbol, swapKey]);

  // trades → particle bursts
  useEffect(() => {
    const e = events[0];
    if (e && e.id !== lastEventId.current) {
      const first = lastEventId.current === 0;
      lastEventId.current = e.id;
      if (!first && (e.kind === "trade" || e.kind === "whale")) apiRef.current?.burst();
    }
  }, [events]);

  const p = forecast;
  const pct = (v: number) => `${Math.round(v * 100)}%`;

  return (
    <div className="sphere-wrap" key={`${symbol}-${swapKey}`}>
      <div className="sphere-mount" ref={mountRef} />
      <div className="callouts" aria-hidden>
        <div className="callout mono" ref={(el) => { calloutRefs.current[0] = el; }} />
        <div className="callout mono" ref={(el) => { calloutRefs.current[1] = el; }} />
        <div className="callout mono" ref={(el) => { calloutRefs.current[2] = el; }} />
      </div>
      <svg className="dial" viewBox="0 0 200 200" aria-hidden>
        <circle cx="100" cy="100" r="97" fill="none" stroke="rgba(88,172,202,0.4)" strokeWidth="1" />
        <circle cx="100" cy="100" r="74" fill="none" stroke="rgba(88,172,202,0.16)" strokeWidth="0.6" strokeDasharray="2 5" />
        {DIAL_TICKS}
        {DIAL_LABELS.map(([txt, x, y]) => (
          <text key={txt} x={x} y={y} textAnchor="middle" fill="rgba(88,172,202,0.75)" fontSize="8" fontFamily="JetBrains Mono, monospace">{txt}</text>
        ))}
      </svg>
      <div className="tip mono" ref={tipRef} />

      <div className="pole up">
        <span className="k">{t("sph.up")}</span>
        {/* spec §B4: small chip strictly under the UP label, centred on the pole axis */}
        {!p?.clearEdge && <div className="edge amber glow-amber">NO CLEAR EDGE</div>}
        <span className="v bull glow-bull">{p ? pct(p.probUp) : "—"}</span>
      </div>
      <div className="pole down">
        <span className="v bear glow-bear">{p ? pct(p.probDown) : "—"}</span>
        <span className="k">{t("sph.down")}</span>
      </div>
      <div className="pole flat">
        <span className="k">{t("sph.flat")}</span>
        <span className="v dim">{p ? pct(p.probFlat) : "—"}</span>
      </div>

      <div className={"recv-badge mono"}>{t("sph.recv")} · {t("sph.coreToAi")}</div>
      <div className="summary mono">{p?.text ?? t("sph.loading")}</div>

      <Style>{sphereCss}</Style>
    </div>
  );
}

/** direction “towards the camera” (from world origin to the camera) — for callout facing */
const _cd = new THREE.Vector3();
function camDirNegate(_cameraDir: THREE.Vector3, camera: THREE.Camera): THREE.Vector3 {
  return _cd.copy(camera.position).normalize();
}

const sphereCss = `
.sphere-wrap { position: relative; height: 100%; min-height: 0; overflow: hidden; }
.sphere-mount { position: absolute; left: 50%; top: 50%; width: var(--D, 86%); height: var(--D, 86%); transform: translate(-50%, -50%); }
.sphere-mount canvas { display: block; }
/* HUD callouts for the top-3 analogs (spec §B1) */
.callouts { position: absolute; inset: 0; pointer-events: none; z-index: 4; }
.callout {
  position: absolute; left: 0; top: 0;
  transform: translate(-9999px, -9999px);
  font-size: calc(var(--fs-xs) * 0.92); letter-spacing: 0.06em;
  padding: calc(var(--u) * 2) calc(var(--u) * 6);
  background: rgba(7,12,19,0.78); border: 1px solid currentColor;
  white-space: nowrap; transition: opacity 0.3s ease;
  text-shadow: 0 0 calc(var(--u) * 6) rgba(0,0,0,0.9);
}
.callout::after {
  content: ""; position: absolute; left: -7px; top: 50%;
  transform: translateY(-50%);
  width: 6px; height: 1px; background: currentColor;
}
@supports (translate: 0 0) {
  .callout { translate: 10px -50%; }
  .callout.flip { translate: calc(-100% - 10px) -50%; }
}
.dial {
  position: absolute; left: 50%; top: 50%;
  width: var(--D, 86%); height: var(--D, 86%);
  transform: translate(-50%, -50%);
  pointer-events: none; z-index: 1; overflow: visible;
  animation: dialSpin 160s linear infinite;
}
@keyframes dialSpin { to { transform: translate(-50%, -50%) rotate(360deg); } }
.tip {
  position: absolute; left: 0; top: 0; z-index: 5; pointer-events: none;
  background: rgba(7,12,19,0.95); border: 1px solid var(--cyan);
  padding: calc(var(--u) * 7) calc(var(--u) * 9);
  font-size: var(--fs-xs); line-height: 1.55; color: var(--ink);
  opacity: 0; transition: opacity 0.15s; white-space: nowrap;
  box-shadow: 0 0 16px rgba(88,172,202,0.3);
}
.tip b { color: var(--cyan); letter-spacing: 0.08em; }
.pole { position: absolute; display: flex; align-items: baseline; gap: calc(var(--u) * 8); font-family: "Orbitron", sans-serif; pointer-events: none; z-index: 2; }
.pole .k { font-size: var(--fs-l); letter-spacing: 0.22em; color: var(--ink); opacity: 0.85; }
.pole .v { font-size: clamp(16px, calc(var(--D, 300px) * 0.115), var(--fs-xl)); font-weight: 800; font-family: "JetBrains Mono", monospace; }
/* labels outside the circle: UP on top, DOWN right under the circle */
.pole.up { top: calc(var(--u) * 6); left: 50%; transform: translateX(-50%); flex-direction: column; align-items: center; gap: 0; }
.pole.down { bottom: calc((100% - var(--D, 86%)) / 2 + var(--u) * 2); left: 50%; transform: translateX(-50%); flex-direction: column-reverse; align-items: center; gap: 0; }
.pole.flat { top: calc(50% + var(--D, 86%) * 0.42); right: calc(var(--u) * 4); flex-direction: column; align-items: flex-end; gap: 0; }
.pole.flat .k, .pole.flat .v { font-size: var(--fs-s); letter-spacing: 0.14em; }
/* spec §B4: NO CLEAR EDGE — small chip strictly under the UP label, centred in the pole column */
.edge {
  position: static; align-self: center;
  margin-top: calc(var(--u) * 4);
  padding: calc(var(--u) * 1) calc(var(--u) * 5);
  border: 1px solid currentColor; border-radius: calc(var(--u) * 2);
  font-family: "JetBrains Mono", monospace; font-size: calc(var(--fs-xs) * 0.82);
  line-height: 1; letter-spacing: 0.18em; white-space: nowrap;
  animation: dotBlink 1.6s ease-in-out infinite;
}
.summary {
  position: absolute; left: calc(var(--u) * 8); right: calc(var(--u) * 8);
  bottom: calc(var(--u) * 4); text-align: center; z-index: 2;
  font-size: calc(var(--fs-xs) * 0.95); color: var(--dim);
  letter-spacing: 0.04em; line-height: 1.5;
  background: linear-gradient(90deg, transparent, rgba(7,12,19,0.85) 15%, rgba(7,12,19,0.85) 85%, transparent);
  padding: calc(var(--u) * 4) 0; pointer-events: none;
}
.recv-badge { position: static; }
@media (max-width: 699px) {
  .sphere-wrap { min-height: calc(var(--u) * 380); }
  .pole .v { font-size: clamp(15px, calc(var(--D, 260px) * 0.13), calc(var(--u) * 46)); }
  .callout { font-size: calc(var(--fs-xs) * 0.8); }
}
`;
