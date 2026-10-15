"use client";

import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { useRef } from "react";

import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

/**
 * NIXE as an exploded assembly drawing: three isometric plates, security at
 * the base, intelligence on it, product on top (the order the Services plate
 * argues for: security designed from the ground up, not bolted on). They sit
 * stacked tight as the drawing enters and separate as you scroll, each with a
 * leader line to its bill of materials.
 *
 * The plates are ink, the markings on their faces are blueprint blue: the
 * finished part and its drawing in one figure. Labels are SVG text on wide
 * screens; below lg the About plate shows the same list as plain HTML, so
 * nothing here is the only copy of the content.
 */

export type Layer = { n: string; name: string; items: readonly string[] };

const CX = 150;
const HW = 130; // half-width of the top face
const HH = 65; // half-height (2:1 isometric)
const T = 16; // plate thickness
const MID = 236; // stack centre
const TIGHT = 24; // gap between plates, assembled
const OPEN = 118; // gap between plates, exploded

/** A point on a plate's top face, u and v in [-1, 1]. */
function iso(u: number, v: number, cy: number) {
  return [CX + 65 * u - 65 * v, cy + 32.5 * u + 32.5 * v] as const;
}
function poly(pts: (readonly [number, number])[]) {
  return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}

function FaceMarks({ kind, cy }: { kind: number; cy: number }) {
  if (kind === 0) {
    // Security: concentric rings and a keyed core.
    return (
      <g stroke="var(--schem)" fill="none">
        {[0.72, 0.46].map((s) => (
          <polygon key={s} points={poly([iso(-s, -s, cy), iso(s, -s, cy), iso(s, s, cy), iso(-s, s, cy)])} />
        ))}
        <polygon
          points={poly([iso(-0.2, -0.2, cy), iso(0.2, -0.2, cy), iso(0.2, 0.2, cy), iso(-0.2, 0.2, cy)])}
          fill="var(--schem)"
          fillOpacity={0.18}
        />
      </g>
    );
  }
  if (kind === 1) {
    // Intelligence: a small graph.
    const nodes = [
      [-0.55, -0.45],
      [0.5, -0.5],
      [0.05, 0.05],
      [-0.45, 0.55],
      [0.55, 0.45],
    ] as const;
    const edges = [
      [0, 2],
      [1, 2],
      [2, 3],
      [2, 4],
      [0, 1],
      [3, 4],
    ];
    return (
      <g stroke="var(--schem)" fill="none">
        {edges.map(([a, b]) => {
          const [x1, y1] = iso(nodes[a][0], nodes[a][1], cy);
          const [x2, y2] = iso(nodes[b][0], nodes[b][1], cy);
          return <line key={`${a}${b}`} x1={x1} y1={y1} x2={x2} y2={y2} strokeOpacity={0.7} />;
        })}
        {nodes.map(([u, v]) => {
          const [x, y] = iso(u, v, cy);
          return <ellipse key={`${u}${v}`} cx={x} cy={y} rx={5} ry={2.6} fill="var(--tone-raise)" />;
        })}
      </g>
    );
  }
  // Product: a grid of tiles.
  const c = [-0.55, 0, 0.55];
  const s = 0.19;
  return (
    <g stroke="var(--schem)" fill="none">
      {c.flatMap((u) =>
        c.map((v) => (
          <polygon
            key={`${u}${v}`}
            points={poly([iso(u - s, v - s, cy), iso(u + s, v - s, cy), iso(u + s, v + s, cy), iso(u - s, v + s, cy)])}
          />
        )),
      )}
    </g>
  );
}

function Plate3D({
  layer,
  kind,
  dy,
  labelOpacity,
}: {
  layer: Layer;
  kind: number;
  dy: MotionValue<number>;
  labelOpacity: MotionValue<number>;
}) {
  const cy = MID;
  const top = poly([[CX, cy - HH], [CX + HW, cy], [CX, cy + HH], [CX - HW, cy]]);
  const left = poly([[CX - HW, cy], [CX, cy + HH], [CX, cy + HH + T], [CX - HW, cy + T]]);
  const right = poly([[CX, cy + HH], [CX + HW, cy], [CX + HW, cy + T], [CX, cy + HH + T]]);

  return (
    <motion.g style={{ y: dy }}>
      <polygon points={left} fill="var(--tone-fg)" fillOpacity={0.08} stroke="var(--tone-fg)" strokeWidth={1} />
      <polygon points={right} fill="var(--tone-fg)" fillOpacity={0.16} stroke="var(--tone-fg)" strokeWidth={1} />
      <polygon points={top} fill="var(--tone-raise)" stroke="var(--tone-fg)" strokeWidth={1.2} />
      <FaceMarks kind={kind} cy={cy} />

      {/* Leader and bill of materials */}
      <motion.g className="hidden lg:inline" style={{ opacity: labelOpacity }}>
        <path d={`M${CX + HW + 6} ${cy}H${CX + HW + 34}`} stroke="var(--schem)" />
        <circle cx={CX + HW + 6} cy={cy} r={2.2} fill="var(--schem)" />
        <text
          x={CX + HW + 42}
          y={cy - 18}
          style={{
            fill: "var(--tone-fg-3)",
            fontFamily: "var(--font-jetbrains), monospace",
            fontSize: 10,
            fontWeight: 500,
            letterSpacing: 1.8,
          }}
        >
          {`${layer.n} / ${layer.name.toUpperCase()}`}
        </text>
        {layer.items.map((item, i) => (
          <text
            key={item}
            x={CX + HW + 42}
            y={cy + 2 + i * 19}
            style={{
              fill: "var(--tone-fg-2)",
              fontFamily: "var(--font-jakarta), system-ui, sans-serif",
              fontSize: 14,
            }}
          >
            {item}
          </text>
        ))}
      </motion.g>
    </motion.g>
  );
}

export function ExplodedStack({ layers }: { layers: readonly Layer[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotionSafe();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.9", "center 0.5"],
  });
  const e = useTransform(scrollYProgress, [0, 1], reduced ? [1, 1] : [0, 1]);
  const labelOpacity = useTransform(e, [0.35, 0.85], [0, 1]);

  // layers[0] is the base. Drawn bottom-up so upper plates occlude lower ones.
  const offset = (k: number) => (k - 1) * TIGHT;
  const spread = (k: number) => (k - 1) * (OPEN - TIGHT);
  const dyTop = useTransform(e, (v) => -(offset(2) + spread(2) * v));
  const dyMid = useTransform(e, () => 0);
  const dyBase = useTransform(e, (v) => offset(2) + spread(2) * v);
  const dys = [dyBase, dyMid, dyTop];

  const guide = useTransform(e, [0, 1], [0, 1]);

  return (
    <div ref={ref} className="relative" aria-hidden>
      <svg viewBox="0 30 560 420" className="block h-auto w-full" style={{ overflow: "visible" }} fill="none">
        {/* Assembly axis */}
        <motion.line
          x1={CX}
          x2={CX}
          y1={MID - 200}
          y2={MID + 200}
          stroke="var(--schem-3)"
          strokeDasharray="4 5"
          style={{ pathLength: guide }}
        />
        {layers.map((layer, k) => (
          <Plate3D key={layer.n} layer={layer} kind={k} dy={dys[k]} labelOpacity={labelOpacity} />
        ))}
        <motion.text
          x={CX - HW}
          y={MID + 209}
          style={{
            opacity: labelOpacity,
            fill: "var(--schem)",
            fontFamily: "var(--font-jetbrains), monospace",
            fontSize: 9,
            letterSpacing: 1.6,
          }}
        >
          FIG. 04 · ASSEMBLY · SECURITY AT THE BASE
        </motion.text>
      </svg>
    </div>
  );
}
