"use client";

import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

/**
 * What the hero lens finds under the dashboard: the pipeline the screen is a
 * window onto, drawn over the screen's own regions. A guest writes in on
 * WhatsApp, an agent drafts, a manager approves, the PMS acts on the rooms,
 * the folio bills with GST, and Razorpay takes the payment.
 *
 * Every label is checked against /clavis or /clavis/privacy, nothing else:
 *   WhatsApp guest comms .......... /clavis (front desk on WhatsApp), privacy (Meta Cloud API)
 *   AI drafts, a manager approves . /clavis (approve with one tap), privacy §4
 *   arrivals first ................ /clavis feature 05
 *   folio, GST, UPI ............... /clavis features 04 and Finance
 *   Razorpay ...................... privacy, sub-processors
 *   Supabase realtime ............. privacy, sub-processors
 *   tenant isolation, RLS, TLS .... privacy, security
 *   one data core ................. /clavis One system
 *
 * It sits inside the drawing skin of the dashboard (Dashboard.tsx), so it
 * measures that skin's `data-anchor` boxes rather than assuming a layout:
 * the same code routes the desktop layout (feed beside rooms, the channel in
 * the gutter between them) and the phone layout (feed above rooms, the
 * channel down the left margin). It measures on resize only, never per frame.
 */

type Box = { x: number; y: number; w: number; h: number };
type Anchors = Record<string, Box>;

const NEED = [
  "frame", "tenant", "live", "pill", "kpis", "feed", "feedHead",
  "chip0", "chip1", "chip2", "rooms", "r301", "r303", "folio", "gst", "paid",
] as const;

const TAGS = [
  { id: "n1", long: "01 · Guest via WhatsApp", short: "01 · Guest · WhatsApp" },
  { id: "n2", long: "02 · AI drafts the reply", short: "02 · AI drafts" },
  { id: "n3", long: "03 · A manager approves", short: "03 · Manager approves" },
  { id: "n4", long: "04 · PMS · housekeeping", short: "04 · PMS · rooms" },
  { id: "n5", long: "05 · Folio → GST", short: "05 · GST" },
  { id: "n6", long: "06 · Razorpay · UPI", short: "06 · Razorpay" },
] as const;

/* Tag metrics. JetBrains Mono advances 0.6em, plus the label's 0.16em
   tracking; at 0.52rem that is a fixed 6.32px a character, so a tag's size
   is arithmetic and needs no second measuring pass. */
const FS = 8.32;
const CH = FS * 0.76;
const PAD_X = 6;
const PAD_Y = 3.5;
const TAG_H = FS + PAD_Y * 2 + 2;
const tagW = (s: string) => s.length * CH - FS * 0.16 + PAD_X * 2 + 2;

const cy = (b: Box) => b.y + b.h / 2;
const right = (b: Box) => b.x + b.w;
const bottom = (b: Box) => b.y + b.h;

type Geometry = {
  tags: { id: string; text: string; x: number; y: number }[];
  notes: { text: string; x: number; y: number; align?: "left" | "right" | "center" }[];
  channel: string;
  ticks: string[];
  leader: string;
  bracket: Box;
  link56: string;
  dim: { x1: number; x2: number; y: number };
  origin: { x: number; y: number };
};

function build(a: Anchors): Geometry | null {
  if (NEED.some((k) => !a[k])) return null;

  const side = right(a.rooms) <= a.feed.x + 1; // feed beside the rooms (sm+)
  const narrow = a.frame.w < 520;
  const text = (i: number) => (narrow ? TAGS[i].short : TAGS[i].long);

  // n1–n4 replace the feed's own labels, left-aligned on the feed's inner edge.
  const inL = a.feedHead.x - 1;
  const rows = [cy(a.feedHead), cy(a.chip0), cy(a.chip1), cy(a.chip2)];
  const tags: Geometry["tags"] = rows.map((y, i) => ({ id: TAGS[i].id, text: text(i), x: inL, y: y - TAG_H / 2 }));

  // n5 sits on "GST invoice", n6 on the PAID chip.
  const fy = cy(a.folio) - TAG_H / 2;
  const n5 = { id: "n5", text: text(4), x: a.gst.x - 6, y: fy };
  const w6 = tagW(text(5));
  const n6 = { id: "n6", text: text(5), x: right(a.paid) + 2 - w6, y: fy };
  tags.push(n5, n6);

  // The channel: the gutter between rooms and feed, or the left margin.
  const cx = side ? (right(a.rooms) + a.feed.x) / 2 : a.feed.x - 8;
  const yGap = a.folio.y - 5; // the gap above the folio strip
  const x5 = n5.x + 12;
  const channel = `M${cx} ${rows[0]}V${yGap}H${x5}V${fy}`;
  const ticks = rows.map((y) => `M${cx} ${y}H${inL - 1}`);

  // Housekeeping acts on rooms 301–303: a dashed leader along the gap under
  // the third row of rooms, up into a bracket round them.
  const bracket = {
    x: a.r301.x - 3,
    y: a.r301.y - 3,
    w: right(a.r303) - a.r301.x + 6,
    h: a.r301.h + 6,
  };
  const yb = bottom(a.r301) + 6.5;
  const bx = bracket.x + bracket.w / 2;
  const leader = `M${cx} ${yb}H${bx}V${bottom(bracket) + 1}`;

  const link56 = `M${n5.x + tagW(n5.text)} ${cy(a.folio)}H${n6.x - 1}`;

  const notes: Geometry["notes"] = [
    { text: "301–303 · arrivals first", x: bx + 14, y: yb },
    { text: "TLS · HTTPS", x: right(a.pill) + 10, y: cy(a.pill) },
    // Beside LIVE when there is room; on a phone, on the free line above it.
    narrow
      ? { text: "Supabase · realtime", x: right(a.live), y: a.live.y - 8, align: "right" }
      : { text: "Supabase · realtime", x: a.live.x - 10, y: cy(a.live), align: "right" },
    { text: "AI output · marked", x: right(a.chip0), y: rows[0], align: "right" },
  ];
  if (!narrow) notes.push({ text: "Tenant · RLS isolated", x: right(a.tenant) + 12, y: cy(a.tenant) });

  return {
    tags,
    notes,
    channel,
    ticks,
    leader,
    bracket,
    link56,
    dim: { x1: a.kpis.x, x2: right(a.kpis), y: a.kpis.y - 8 },
    origin: { x: cx, y: rows[0] },
  };
}

const TAG_STYLE: CSSProperties = {
  position: "absolute",
  whiteSpace: "nowrap",
  fontSize: FS,
  lineHeight: 1,
  padding: `${PAD_Y}px ${PAD_X}px`,
  border: "1px solid var(--schem)",
  background: "var(--schem-bg)",
};

const NOTE_STYLE: CSSProperties = {
  position: "absolute",
  whiteSpace: "nowrap",
  fontSize: "0.5rem",
  lineHeight: 1,
  padding: "1px 4px",
  background: "var(--schem-bg)",
};

export function PipelineOverlay() {
  const ref = useRef<HTMLDivElement>(null);
  const [g, setG] = useState<Geometry | null>(null);
  const marker = `pl${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useLayoutEffect(() => {
    const el = ref.current;
    const host = el?.parentElement;
    if (!el || !host) return;

    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        // Host and anchors sit inside the same translated lens layer, so the
        // differences between their rects are exact.
        const o = host.getBoundingClientRect();
        const out: Anchors = {};
        host.querySelectorAll<HTMLElement>("[data-anchor]").forEach((n) => {
          const b = n.getBoundingClientRect();
          out[n.dataset.anchor as string] = { x: b.left - o.left, y: b.top - o.top, w: b.width, h: b.height };
        });
        setG(build(out));
      });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host);
    const frame = host.querySelector('[data-anchor="frame"]');
    if (frame) ro.observe(frame);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={ref} aria-hidden className="pointer-events-none absolute inset-0" style={{ overflow: "visible" }}>
      {g && (
        <>
          <svg
            width="100%"
            height="100%"
            fill="none"
            style={{ position: "absolute", inset: 0, overflow: "visible" }}
          >
            <defs>
              <marker
                id={marker}
                viewBox="0 0 8 8"
                refX="7.5"
                refY="4"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M0 0L8 4L0 8Z" style={{ fill: "var(--schem)" }} />
              </marker>
            </defs>

            {/* One data core: a dimension across the KPI row */}
            <g stroke="var(--schem-2)">
              <path d={`M${g.dim.x1} ${g.dim.y}H${g.dim.x2}`} />
              <path d={`M${g.dim.x1} ${g.dim.y - 4}V${g.dim.y + 4}M${g.dim.x2} ${g.dim.y - 4}V${g.dim.y + 4}`} />
            </g>

            {/* The flow */}
            <path d={g.channel} stroke="var(--schem)" markerEnd={`url(#${marker})`} />
            {g.ticks.map((d) => (
              <path key={d} d={d} stroke="var(--schem)" markerEnd={`url(#${marker})`} />
            ))}
            <path d={g.link56} stroke="var(--schem)" markerEnd={`url(#${marker})`} />
            <circle cx={g.origin.x} cy={g.origin.y} r={2.5} style={{ fill: "var(--schem)" }} />

            {/* Housekeeping → rooms 301–303 */}
            <path d={g.leader} stroke="var(--schem-2)" strokeDasharray="3 3" markerEnd={`url(#${marker})`} />
            <rect
              x={g.bracket.x}
              y={g.bracket.y}
              width={g.bracket.w}
              height={g.bracket.h}
              rx={4}
              stroke="var(--schem)"
            />
          </svg>

          <span
            className="schem-label"
            style={{
              ...NOTE_STYLE,
              left: (g.dim.x1 + g.dim.x2) / 2,
              top: g.dim.y,
              transform: "translate(-50%, -50%)",
            }}
          >
            One data core · dashboard = books
          </span>

          {g.notes.map((n) => (
            <span
              key={n.text}
              className="schem-label"
              style={{
                ...NOTE_STYLE,
                left: n.x,
                top: n.y,
                transform:
                  n.align === "right"
                    ? "translate(-100%, -50%)"
                    : n.align === "center"
                      ? "translate(-50%, -50%)"
                      : "translateY(-50%)",
              }}
            >
              {n.text}
            </span>
          ))}

          {g.tags.map((t) => (
            <span key={t.id} className="schem-label" style={{ ...TAG_STYLE, left: t.x, top: t.y }}>
              {t.text}
            </span>
          ))}
        </>
      )}
    </div>
  );
}
