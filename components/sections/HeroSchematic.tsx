"use client";

import { motion, type MotionValue } from "framer-motion";
import type { CSSProperties } from "react";

/**
 * What the hero lens sees: the hero's own drawing, registered to the finished
 * surface, plus something the surface does not show at all, the architecture
 * of an intelligent system with its trust engineered in. The headline says
 * "engineering trust into intelligent systems"; under the lens, that is
 * literally what is on the page.
 *
 * LAYOUT CONTRACT: the first block below must mirror Hero's surface layout
 * (flex column, centre stage, base rail, same paddings and type sizes), or the
 * drawing will not sit under the thing it is a drawing of. If you change the
 * hero's spacing or type, change it here too.
 *
 * The diagram is generic and illustrative (no client, no invented metrics),
 * the shape of system we build, not a claim about any one engagement.
 */

export const HERO_HEADLINE = ["Engineering trust", "into intelligent", "systems."];
export const HERO_LEDE =
  "Boutique cybersecurity, AI, and applied software consulting for teams who'd rather build it right the first time.";
export const HERO_H1_STYLE: CSSProperties = {
  fontFamily: "var(--font-jakarta), system-ui, sans-serif",
  fontSize: "clamp(2.6rem, 6.6vw, 7.4rem)",
  fontWeight: 800,
  letterSpacing: "-0.035em",
};

type Node = { x: number; y: number; w?: number; label: string; n: string };

const NODES: Node[] = [
  { x: 0, y: 30, label: "User", n: "01" },
  { x: 234, y: 30, label: "Edge · WAF", n: "02" },
  { x: 468, y: 30, label: "Identity · AuthZ", n: "03" },
  { x: 468, y: 150, label: "App service", n: "04" },
  { x: 234, y: 150, label: "Guardrails", n: "05" },
  { x: 0, y: 150, label: "Model", n: "06" },
  { x: 0, y: 262, label: "Retrieval", n: "07" },
  { x: 234, y: 262, label: "Vector store", n: "08" },
  { x: 468, y: 262, label: "Eval harness", n: "09" },
  { x: 234, y: 392, w: 366, label: "Audit log · append-only", n: "10" },
];

const NW = 132;
const NH = 40;

function SystemDiagram() {
  return (
    <svg
      viewBox="-24 -10 648 460"
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      style={{ width: "100%", height: "100%", overflow: "visible" }}
    >
      <defs>
        <marker id="hs-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L8 4L0 8Z" style={{ fill: "var(--schem)" }} />
        </marker>
      </defs>

      {/* Trust boundary around the model tier */}
      <rect x={-16} y={124} width={398} height={196} stroke="var(--schem-2)" strokeDasharray="6 5" />
      <text x={-16} y={114} className="hs-t" style={{ fill: "var(--schem)" }}>
        TRUST BOUNDARY · MODEL TIER
      </text>

      {/* Flow */}
      <g stroke="var(--schem)" strokeWidth={1}>
        <path d="M132 50H234" markerEnd="url(#hs-arrow)" />
        <path d="M366 50H468" markerEnd="url(#hs-arrow)" />
        <path d="M534 70V150" markerEnd="url(#hs-arrow)" />
        <path d="M468 170H366" markerEnd="url(#hs-arrow)" />
        <path d="M234 170H132" markerEnd="url(#hs-arrow)" />
        <path d="M66 190V262" markerEnd="url(#hs-arrow)" />
        <path d="M132 282H234" markerEnd="url(#hs-arrow)" />
      </g>
      <g stroke="var(--schem-2)" strokeDasharray="3 4">
        <path d="M534 190V262" markerEnd="url(#hs-arrow)" />
        <path d="M534 302V392" markerEnd="url(#hs-arrow)" />
        <path d="M300 190V230H190V302Q190 340 300 392" />
        <path d="M300 302V392" markerEnd="url(#hs-arrow)" />
      </g>

      {/* Edge labels */}
      <g className="hs-t" style={{ fill: "var(--schem)" }}>
        <text x={160} y={42}>TLS 1.3</text>
        <text x={398} y={42}>mTLS</text>
        <text x={542} y={114}>SCOPED TOKEN</text>
        <text x={150} y={162}>FILTERED</text>
        <text x={542} y={232}>GATES RELEASE</text>
        <text x={74} y={232}>TOP-K</text>
      </g>

      {/* Nodes */}
      {NODES.map((n) => {
        const w = n.w ?? NW;
        return (
          <g key={n.n}>
            <rect x={n.x} y={n.y} width={w} height={NH} style={{ fill: "var(--schem-bg)" }} stroke="var(--schem)" />
            <path
              d={`M${n.x} ${n.y + 8}V${n.y}H${n.x + 8}M${n.x + w - 8} ${n.y + NH}H${n.x + w}V${n.y + NH - 8}`}
              stroke="var(--schem)"
              strokeWidth={2}
            />
            <text x={n.x + 8} y={n.y - 5} className="hs-n" style={{ fill: "var(--schem)" }}>
              {n.n}
            </text>
            <text
              x={n.x + w / 2}
              y={n.y + NH / 2 + 3.5}
              textAnchor="middle"
              className="hs-l"
              style={{ fill: "var(--schem)" }}
            >
              {n.label.toUpperCase()}
            </text>
          </g>
        );
      })}

      {/* Callouts */}
      <g stroke="var(--schem-2)">
        <path d="M366 168L400 214H452" />
        <path d="M366 278L400 330H452" />
        <path d="M600 40L612 4" />
      </g>
      <g className="hs-t" style={{ fill: "var(--schem)" }}>
        <text x={404} y={226}>PROMPT INJECTION → BLOCKED</text>
        <text x={404} y={342}>AES-256 · ENCRYPTED AT REST</text>
        <text x={500} y={0}>LEAST PRIVILEGE</text>
        <text x={234} y={452}>EVERY DECISION · TRACEABLE</text>
      </g>
    </svg>
  );
}

/** The phone-width drawing: the same idea, four stops. */
function SystemDiagramCompact() {
  const row = [
    { x: 0, label: "User" },
    { x: 92, label: "Edge" },
    { x: 184, label: "AuthZ" },
    { x: 276, label: "Model" },
  ];
  return (
    <svg viewBox="-6 -14 362 150" preserveAspectRatio="xMidYMid meet" fill="none" style={{ width: "100%", height: "100%" }}>
      <defs>
        <marker id="hs-arrow-c" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0L8 4L0 8Z" style={{ fill: "var(--schem)" }} />
        </marker>
      </defs>
      <rect x={262} y={-6} width={92} height={62} stroke="var(--schem-2)" strokeDasharray="5 4" />
      {row.map((n, i) => (
        <g key={n.label}>
          <rect x={n.x} y={10} width={64} height={30} style={{ fill: "var(--schem-bg)" }} stroke="var(--schem)" />
          <text x={n.x + 32} y={29} textAnchor="middle" className="hs-l" style={{ fill: "var(--schem)" }}>
            {n.label.toUpperCase()}
          </text>
          {i < row.length - 1 && <path d={`M${n.x + 64} 25H${n.x + 92}`} stroke="var(--schem)" markerEnd="url(#hs-arrow-c)" />}
        </g>
      ))}
      <rect x={92} y={96} width={156} height={30} style={{ fill: "var(--schem-bg)" }} stroke="var(--schem)" />
      <text x={170} y={115} textAnchor="middle" className="hs-l" style={{ fill: "var(--schem)" }}>
        AUDIT LOG
      </text>
      <path d="M308 40V111H248" stroke="var(--schem-2)" strokeDasharray="3 4" markerEnd="url(#hs-arrow-c)" />
      <text x={262} y={-10} className="hs-t" style={{ fill: "var(--schem)" }}>TRUST BOUNDARY</text>
    </svg>
  );
}

function Note({ children, style }: { children: string; style?: CSSProperties }) {
  return (
    <span className="schem-label absolute whitespace-nowrap" style={style}>
      {children}
    </span>
  );
}

export function HeroSchematic({
  contentY,
  contentOpacity,
  clock,
}: {
  contentY: MotionValue<number>;
  contentOpacity: MotionValue<number>;
  clock: string;
}) {
  return (
    <div className="relative flex h-full flex-col">
      {/* Mirrors the surface's centre stage */}
      <motion.div
        className="relative flex flex-1 items-center px-6 md:px-10"
        style={{ y: contentY, opacity: contentOpacity }}
      >
        <div className="relative w-full max-w-[1440px] mx-auto">
          <div className="relative">
            {/* The guides and the bracket live INSIDE the h1: their offsets are
                in em, and only there do they resolve against the headline's
                size rather than the 16px around it. */}
            <h1
              className="draft relative uppercase schem-outline"
              style={{ ...HERO_H1_STYLE, lineHeight: 0.92, "--lh": 0.92 } as CSSProperties}
            >
              <span className="draft-guides is-static" />
              <span
                aria-hidden
                className="absolute"
                style={{ left: -16, top: "0.14em", bottom: "0.08em", width: 1, background: "var(--schem-2)" }}
              />
              {HERO_HEADLINE.map((l) => (
                <span key={l} className="draft-line">
                  {l}
                </span>
              ))}
            </h1>
            <Note style={{ left: 0, top: -26 }}>H1 · Jakarta 800 · 7.4rem · track −0.035em · LH 0.92</Note>
          </div>

          <p
            className="relative mt-9 max-w-[42ch] leading-relaxed"
            style={{ fontSize: "1.05rem", color: "var(--schem)" }}
          >
            {HERO_LEDE}
            <span
              aria-hidden
              className="absolute left-0 right-0"
              style={{ bottom: -10, height: 1, background: "var(--schem-2)" }}
            />
            <Note style={{ right: 0, bottom: -26 }}>Measure · 42ch</Note>
          </p>

          <div className="mt-11 flex flex-wrap items-center gap-3">
            {["Request a Consultation", "View Work"].map((t) => (
              <span
                key={t}
                className="relative inline-flex items-center justify-center"
                style={{ height: 48, paddingInline: 28, border: "1px dashed var(--schem)" }}
              >
                <span className="mono-label" style={{ color: "var(--schem)" }}>
                  {t}
                </span>
                <Note style={{ left: 0, top: -18 }}>48 px</Note>
              </span>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Mirrors the surface's base rail */}
      <div className="relative px-6 md:px-10 pb-7 md:pb-8">
        <div className="max-w-[1440px] mx-auto">
          <div
            className="flex flex-col-reverse gap-3 pt-5 md:flex-row md:items-center md:justify-between"
            style={{ borderTop: "1px solid var(--schem-2)" }}
          >
            <span className="mono-label" style={{ color: "var(--schem)" }}>
              {clock}
            </span>
            {/* Same wrapper as the surface, so the rail is the same height at
                every breakpoint (the surface's right side is empty below sm). */}
            <div className="flex items-center gap-6">
              <span className="mono-label hidden sm:inline" style={{ color: "var(--schem)" }}>
                Grid 32 · Gutter 40 · Measure 1440
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* The system nobody sees */}
      <div
        className="absolute hidden md:block"
        style={{ left: "55%", right: "3.5%", top: "15%", bottom: "19%" }}
      >
        <SystemDiagram />
      </div>
      <div className="absolute md:hidden" style={{ left: "6%", right: "6%", top: "11%", height: "17%" }}>
        <SystemDiagramCompact />
      </div>
    </div>
  );
}
