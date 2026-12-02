"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";

import { posesFor, project } from "@/components/three/camera";
import {
  CORE_H,
  CORE_Y,
  KIND,
  LAYER,
  SPIN,
  X_OUTLINE_MARK,
  buildSystem,
  layerOffsets,
  type V3,
} from "@/components/three/model";
import { MARK_H, MARK_W, SKELETON, X_NODE } from "@/lib/mark";

/**
 * The hero's drawing layer: its copy, and the two luminous drawings that
 * stand in for the 3D system (components/three/) when it is not running.
 *
 *   CoreDrawing    the X, drafted exactly where the cold open's X was. It is
 *                  what first paint shows while three.js loads, and the 3D
 *                  scene starts square on to the same X at the same size, so
 *                  the crossfade from one to the other is a registration,
 *                  not a cut.
 *   SystemDrawing  the whole system, projected from the SAME model through
 *                  the SAME rest-pose camera as the scene (camera.ts). It is
 *                  the static hero under reduced motion, without WebGL, or
 *                  if the scene fails to load; and when the scene arrives
 *                  late, the canvas draws in on top of it, line on line.
 *
 * The architecture is generic and illustrative: no client, no invented
 * metrics, the shape of system we build rather than a claim about one.
 */

export const HERO_HEADLINE = ["Engineering trust", "into intelligent", "systems."];
/** What NIXE sells, in the order the page argues it (2026-11-19): websites, our products, cybersecurity. The
 *  description in app/layout.tsx is this sentence; keep the two in step.
 *  "plus" keeps two "and"s from stacking. It runs two lines on desktop and
 *  three on phones; re-check the breaks if it grows, because on a phone the
 *  copy sits at the foot of the frame and every extra line lifts the
 *  headline. */
export const HERO_LEDE =
  "Websites built and looked after end to end, products we make in house, and cybersecurity consulting for organisations that can't afford to get it wrong.";
export const HERO_H1_STYLE: CSSProperties = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  fontSize: "clamp(2.5rem, 5.6vw, 6.4rem)",
  fontWeight: 800,
  letterSpacing: "-0.035em",
};

/**
 * What the lens finds when it passes over a module: the architecture the
 * headline is talking about. The same vocabulary the v2 hero lens carried.
 * `xr` marks the ten that X-ray names all at once (fifteen at once stack up
 * into an unreadable column).
 */
export const HERO_NOTES: { anchor: string; text: string; xr?: boolean }[] = [
  { anchor: "waf", text: "Edge · WAF", xr: true },
  { anchor: "authz", text: "Identity · AuthZ", xr: true },
  { anchor: "priv", text: "Least privilege" },
  { anchor: "audit", text: "Audit log · append-only", xr: true },
  { anchor: "aes", text: "AES-256 · encrypted at rest", xr: true },
  { anchor: "guard", text: "Guardrails", xr: true },
  { anchor: "model", text: "Model", xr: true },
  { anchor: "retrieval", text: "Retrieval" },
  { anchor: "vector", text: "Vector store", xr: true },
  { anchor: "eval", text: "Eval harness", xr: true },
  { anchor: "app", text: "App service", xr: true },
  { anchor: "user", text: "User" },
  { anchor: "tls", text: "TLS 1.3" },
  { anchor: "mtls", text: "mTLS" },
  { anchor: "trace", text: "Every decision · traceable", xr: true },
];

/* ─── The X, where the cold open left it ─────────────────────── */

const X_STROKES = SKELETON.filter((s) => s.letter === 2);

/** The X's outline in mark units: the union of its two bars (model.ts). */
const X_PATH = `M${X_OUTLINE_MARK.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}Z`;

export function CoreDrawing({ className }: { className?: string }) {
  return (
    <div className={`hero-core-drawing ${className ?? ""}`} aria-hidden>
      <svg viewBox={`0 0 ${MARK_W} ${MARK_H}`} fill="none" style={{ width: "100%", height: "100%", overflow: "visible" }}>
        {/* Guides: cap line, baseline, waist. */}
        <g stroke="var(--schem-2)" vectorEffect="non-scaling-stroke">
          <path d={`M136 0H279M136 100H279`} vectorEffect="non-scaling-stroke" />
          <path d={`M146 50H269`} strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
        </g>
        {/* Skeleton. */}
        <g stroke="var(--schem)" strokeWidth={1}>
          {X_STROKES.map((s) => (
            <path key={s.d} d={s.d} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
        {/* The X itself. */}
        <path d={X_PATH} stroke="#F6F2EB" strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
        <circle cx={X_NODE.x} cy={X_NODE.y} r={3.4} fill="#F6F2EB" />
      </svg>
    </div>
  );
}

/* ─── The whole system, projected ────────────────────────────── */

type Pt = [number, number];
type Drawn = {
  main: string;
  soft: string;
  dome: string;
  core: string;
  cons: string;
  floor: string[];
  /** Where the core is, and how big its glow is. */
  glow: { x: number; y: number; r: number };
  /** The graph's nodes, and packets caught mid-route. */
  nodes: Pt[];
  packets: Pt[];
};

function drawSystem(w: number, h: number, vw: number, lite: boolean): Drawn {
  const { rest } = posesFor(w, h, vw);
  const model = buildSystem(lite);
  const L = layerOffsets(0);
  const pt = (p: V3, l: number) => project(rest, w, h, [p[0], p[1] + L[l], p[2]]);
  const xy = (p: V3, l: number): Pt => {
    const [x, y] = pt(p, l);
    return [x, y];
  };
  const seg = (a: V3, la: number, b: V3, lb: number) => {
    const [x1, y1] = pt(a, la);
    const [x2, y2] = pt(b, lb);
    return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };
  const [cx, cy] = pt([0, CORE_Y, 0], LAYER.INT);
  const [, capY] = pt([0, CORE_Y + CORE_H / 2, 0], LAYER.INT);
  // A packet on each route, part-way along it (as if the system were
  // stopped mid-flow), skipping the two patrols round the base.
  const packets = model.routes.slice(0, -2).map((r, i): Pt => {
    const j = Math.min(r.length - 2, 1 + (i % Math.max(1, r.length - 2)));
    const [x1, y1] = xy(r[j].p, r[j].l);
    const [x2, y2] = xy(r[j + 1].p, r[j + 1].l);
    const t = 0.3 + 0.4 * ((i * 0.618) % 1);
    return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
  });
  const out: Drawn = {
    main: "",
    soft: "",
    dome: "",
    core: "",
    cons: "",
    floor: ["", "", ""],
    glow: { x: cx, y: cy, r: Math.abs(cy - capY) * 4.2 },
    nodes: model.nodes.map((n) => xy(n, LAYER.INT)),
    packets,
  };
  // The X turns to face the viewer, as it does in the scene (HeroScene sets
  // its spin to −θ), so it always reads as the mark.
  const face = (p: V3): V3 => {
    const c = Math.cos(-rest.theta);
    const s = Math.sin(-rest.theta);
    return [c * p[0] - s * p[2], p[1], s * p[0] + c * p[2]];
  };
  for (const s of model.segs) {
    if (s.kind === KIND.SCAN) continue;
    const d = s.spin === SPIN.CORE ? seg(face(s.a), s.la, face(s.b), s.lb) : seg(s.a, s.la, s.b, s.lb);
    if (s.kind === KIND.CORE) out.core += d;
    else if (s.kind === KIND.DOME) out.dome += d;
    else if (s.kind === KIND.CONS || s.kind === KIND.DIM) out.cons += d;
    else if (s.kind === KIND.PATH || s.w < 0.8) out.soft += d;
    else out.main += d;
  }
  // The construction floor, fading out with distance from the stack.
  const R = 12;
  for (let i = -R; i <= R; i++) {
    const band = Math.abs(i) <= 4 ? 0 : Math.abs(i) <= 8 ? 1 : 2;
    const ext = Math.sqrt(Math.max(0, R * R - i * i));
    out.floor[band] += seg([i, 0, -ext], 3, [i, 0, ext], 3) + seg([-ext, 0, i], 3, [ext, 0, i], 3);
  }
  return out;
}

export function SystemDrawing({ lite = false }: { lite?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState<{ w: number; h: number; vw: number } | null>(null);

  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setSize((s) => (s && s.w === w && s.h === h ? s : { w, h, vw: window.innerWidth }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const d = useMemo(() => (size ? drawSystem(size.w, size.h, size.vw, lite) : null), [size, lite]);
  const glowId = `hs-glow-${useId().replace(/:/g, "")}`;

  return (
    <svg
      ref={ref}
      className="hero-system-drawing"
      viewBox={size ? `0 0 ${size.w} ${size.h}` : "0 0 1 1"}
      fill="none"
      aria-hidden
    >
      <defs>
        <radialGradient id={glowId}>
          <stop offset="0" stopColor="#AAA7A2" stopOpacity={0.34} />
          <stop offset="0.4" stopColor="#928F8B" stopOpacity={0.12} />
          <stop offset="1" stopColor="#928F8B" stopOpacity={0} />
        </radialGradient>
      </defs>
      {d && (
        <>
          {/* The core lights the drawing round it, as it does the system. */}
          <circle cx={d.glow.x} cy={d.glow.y} r={d.glow.r} fill={`url(#${glowId})`} />
          <path d={d.floor[2]} stroke="var(--schem)" strokeOpacity={0.05} />
          <path d={d.floor[1]} stroke="var(--schem)" strokeOpacity={0.09} />
          <path d={d.floor[0]} stroke="var(--schem)" strokeOpacity={0.14} />
          <path d={d.cons} stroke="var(--schem)" strokeOpacity={0.4} strokeDasharray="3 4" />
          <path d={d.dome} stroke="var(--schem)" strokeOpacity={0.42} />
          <path d={d.soft} stroke="var(--schem)" strokeOpacity={0.55} />
          <path d={d.main} stroke="var(--schem)" strokeWidth={1.3} />
          <path d={d.core} stroke="#F6F2EB" strokeWidth={1.6} />
          <g fill="#F6F2EB">
            {d.nodes.map(([x, y], i) => (
              <circle key={`n${i}`} cx={x} cy={y} r={1.8} fillOpacity={0.8} />
            ))}
          </g>
          <g className="hero-system-packets" fill="#F6F2EB">
            {d.packets.map(([x, y], i) => (
              <circle key={`p${i}`} cx={x} cy={y} r={2.6} />
            ))}
          </g>
        </>
      )}
    </svg>
  );
}
