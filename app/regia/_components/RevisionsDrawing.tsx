"use client";

import { useInView } from "framer-motion";
import { useRef, type CSSProperties, type ReactNode } from "react";

/**
 * 03 · "Not a demo. A working office." drawn: the booking form as a
 * wireframe, with a drafting revision cloud and delta on each change that
 * came back from the owner. A working office revises the drawing; these are
 * the revisions.
 *
 * Sources: this page's copy (RegiaPage, RegiaProof): "per-unit billing on
 * the items that vary, advances set as a share of hall rent, an afternoon
 * slot alongside the evening one, money fields that step in thousands
 * rather than ones. None of it was on the first spec. All of it came back
 * from the owner." Checked against the app (smb-hall-management, read only):
 *   △1 supabase/migrations/015 (per-unit bill items, rate × quantity) and
 *      021 (generator, EB and water billed per unit);
 *   △2 src/lib/utils/forecast.ts and BookingCreatePage.vue: the advance is
 *      suggested from the hall rent (the client's own range is not shown);
 *   △3 supabase/migrations/016: 'afternoon' added between morning and
 *      evening;
 *   △4 BookingCreatePage.vue, BillItemsTable.vue: money inputs step 1000.
 * The figures are the booking the page follows (hall/booking.ts): Sat 14
 * Nov 2026, hall rent ₹85,000, AC 6 h × ₹2,000, generator 5 × ₹1,300.
 * Illustrative, drawn in code; the customer field is left blank.
 *
 * Plotted once in view (regia.css, `.rg-rev`): the form's boxes, then each
 * cloud scalloped round its change with its delta, then the revision list.
 * Decorative (aria-hidden): the paragraph beside it carries the meaning.
 */

const VW = 440;
const VH = 430;
const LX = 18; // label column
const FX = 128; // field column
const FW = VW - FX - 18;

/** A revision cloud round a box: scallops bulging outward, clockwise. */
function cloud(x: number, y: number, w: number, h: number, r = 8): string {
  const pts: [number, number][] = [];
  const along = (ax: number, ay: number, bx: number, by: number) => {
    const L = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(L / (r * 1.7)));
    for (let i = 0; i < n; i++) pts.push([ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n]);
  };
  along(x, y, x + w, y);
  along(x + w, y, x + w, y + h);
  along(x + w, y + h, x, y + h);
  along(x, y + h, x, y);
  pts.push([x, y]);
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1];
    const [qx, qy] = pts[i];
    const rr = Math.hypot(qx - px, qy - py) * 0.56;
    d += `A${rr.toFixed(1)} ${rr.toFixed(1)} 0 0 1 ${qx.toFixed(1)} ${qy.toFixed(1)}`;
  }
  return d;
}

/** A revision delta: a triangle with its number. */
function Delta({ n, x, y, k }: { n: number; x: number; y: number; k: number }) {
  return (
    <g className="rg-rev-delta" style={{ "--k": k } as CSSProperties}>
      <path d={`M${x} ${y - 9}L${x + 9.5} ${y + 7}L${x - 9.5} ${y + 7}Z`} />
      <text x={x} y={y + 4.5} textAnchor="middle">
        {n}
      </text>
    </g>
  );
}

function Label({ x, y, children, cls = "" }: { x: number; y: number; children: ReactNode; cls?: string }) {
  return (
    <text className={`rg-rev-t ${cls}`} x={x} y={y}>
      {children}
    </text>
  );
}

/** A field box, plotted. */
function Box({ x, y, w, h = 22, k }: { x: number; y: number; w: number; h?: number; k: number }) {
  return (
    <rect className="rg-rev-box" x={x} y={y} width={w} height={h} rx={3} pathLength={1} style={{ "--k": k } as CSSProperties} />
  );
}

export function RevisionsDrawing() {
  const ref = useRef<SVGSVGElement>(null);
  const on = useInView(ref, { once: true, amount: 0.3 });

  // Rows, top to bottom.
  const yDate = 54;
  const ySlot = 92;
  const yCust = 130;
  const yRent = 168;
  const yBill = 210;
  const yAdv = 312;
  const segW = FW / 3;

  return (
    <svg
      ref={ref}
      className={`rg-rev ${on ? "is-on" : ""}`}
      // Headroom above the title, where X-ray hangs its figure tag.
      viewBox={`0 -16 ${VW} ${VH + 16}`}
      fill="none"
      aria-hidden
    >
      {/* Title block */}
      <Label x={LX} y={20} cls="rg-rev-head">
        Booking form
      </Label>
      <Label x={VW - 18} y={20} cls="rg-rev-head rg-rev-end">
        Rev △4 · from the owner
      </Label>
      <path className="rg-rev-rule" d={`M${LX} 30H${VW - 18}`} pathLength={1} />

      {/* Date */}
      <Label x={LX} y={yDate + 15}>Date</Label>
      <Box x={FX} y={yDate} w={FW} k={0} />
      <Label x={FX + 10} y={yDate + 15} cls="rg-rev-v">
        Sat 14 Nov 2026
      </Label>

      {/* Slot: morning | afternoon | evening */}
      <Label x={LX} y={ySlot + 15}>Slot</Label>
      <Box x={FX} y={ySlot} w={FW} k={1} />
      <path className="rg-rev-rule" d={`M${FX + segW} ${ySlot}V${ySlot + 22}M${FX + segW * 2} ${ySlot}V${ySlot + 22}`} pathLength={1} />
      <Label x={FX + segW / 2} y={ySlot + 15} cls="rg-rev-v rg-rev-mid">Morning</Label>
      <Label x={FX + segW * 1.5} y={ySlot + 15} cls="rg-rev-v rg-rev-mid rg-rev-on">Afternoon</Label>
      <Label x={FX + segW * 2.5} y={ySlot + 15} cls="rg-rev-v rg-rev-mid">Evening</Label>

      {/* Customer: left blank, on purpose */}
      <Label x={LX} y={yCust + 15}>Customer</Label>
      <Box x={FX} y={yCust} w={FW} k={2} />
      <path className="rg-rev-blank" d={`M${FX + 10} ${yCust + 11}H${FX + 120}`} />

      {/* Hall rent, with its stepper */}
      <Label x={LX} y={yRent + 15}>Hall rent</Label>
      <Box x={FX} y={yRent} w={FW} k={3} />
      <Label x={FX + 10} y={yRent + 15} cls="rg-rev-v">₹ 85,000</Label>
      <path className="rg-rev-rule" d={`M${FX + FW - 44} ${yRent}V${yRent + 22}`} pathLength={1} />
      <path className="rg-rev-glyph" d={`M${FX + FW - 27} ${yRent + 9}l5 -5l5 5M${FX + FW - 27} ${yRent + 13}l5 5l5 -5`} />
      <Label x={FX + FW - 52} y={yRent + 15} cls="rg-rev-v rg-rev-end rg-rev-dim">± 1,000</Label>

      {/* Bill items: quantity × rate */}
      <Label x={LX} y={yBill + 15}>Bill items</Label>
      <Box x={FX} y={yBill} w={FW} h={78} k={4} />
      {[
        ["AC", "6 h × ₹2,000", "₹12,000"],
        ["Generator", "5 × ₹1,300", "₹6,500"],
        ["Cleaning", "", "₹4,000"],
      ].map(([name, qty, amt], i) => (
        <g key={name}>
          <Label x={FX + 10} y={yBill + 20 + i * 22} cls="rg-rev-v">{name}</Label>
          {qty && (
            <Label x={FX + 96} y={yBill + 20 + i * 22} cls="rg-rev-v rg-rev-on">{qty}</Label>
          )}
          <Label x={FX + FW - 10} y={yBill + 20 + i * 22} cls="rg-rev-v rg-rev-end">{amt}</Label>
        </g>
      ))}

      {/* Advance: from the hall rent */}
      <Label x={LX} y={yAdv + 15}>Advance</Label>
      <Box x={FX} y={yAdv} w={FW * 0.42} k={5} />
      <Label x={FX + 10} y={yAdv + 15} cls="rg-rev-v">₹ —</Label>
      {/* The advance is taken from the rent: a bracket between them, clear
          of the bill on the left. */}
      <path className="rg-rev-rule" d={`M${FX} ${yAdv + 11}H${FX - 12}V${yRent + 11}H${FX - 2}`} pathLength={1} />
      <path className="rg-rev-glyph" d={`M${FX - 7} ${yRent + 7}L${FX - 2} ${yRent + 11}L${FX - 7} ${yRent + 15}`} />
      <Label x={FX + FW - 8} y={yAdv + 15} cls="rg-rev-v rg-rev-on rg-rev-end">Share of hall rent</Label>

      {/* The clouds, each round its change, and its delta */}
      <path className="rg-rev-cloud" style={{ "--k": 0 } as CSSProperties} pathLength={1} d={cloud(FX + 96 - 8, yBill + 7, 104, 40)} />
      <Delta n={1} x={FX + 96 + 104} y={yBill + 2} k={0} />
      <path className="rg-rev-cloud" style={{ "--k": 1 } as CSSProperties} pathLength={1} d={cloud(FX + FW * 0.42 + 26, yAdv - 5, FW * 0.58 - 24, 32)} />
      <Delta n={2} x={FX + FW + 4} y={yAdv - 9} k={1} />
      <path className="rg-rev-cloud" style={{ "--k": 2 } as CSSProperties} pathLength={1} d={cloud(FX + segW - 4, ySlot - 6, segW + 8, 34)} />
      <Delta n={3} x={FX + segW * 2 + 6} y={ySlot - 9} k={2} />
      <path className="rg-rev-cloud" style={{ "--k": 3 } as CSSProperties} pathLength={1} d={cloud(FX + FW - 118, yRent - 6, 122, 34)} />
      <Delta n={4} x={FX + FW + 6} y={yRent - 9} k={3} />

      {/* The revision list */}
      <path className="rg-rev-rule" d={`M${LX} ${VH - 74}H${VW - 18}`} pathLength={1} />
      <g className="rg-rev-list">
        <Label x={LX} y={VH - 52}>△1 Per-unit billing</Label>
        <Label x={LX + 212} y={VH - 52}>△2 Advance from the rent</Label>
        <Label x={LX} y={VH - 32}>△3 An afternoon slot</Label>
        <Label x={LX + 212} y={VH - 32}>△4 Steps of a thousand</Label>
        <Label x={LX} y={VH - 8} cls="rg-rev-dim">None on the first spec · illustrative</Label>
      </g>
    </svg>
  );
}
