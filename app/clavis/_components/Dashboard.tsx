import type { CSSProperties, ReactNode } from "react";

import { AMBER } from "./brand";
import { ROOM_STATUS, type RoomStatus } from "./hotel";

/**
 * The Clavis dashboard, drawn in code. Clavis is pre-launch, so there are no
 * screenshots: this is an illustration of the documented feature set, with
 * invented figures (the page says so beside it).
 *
 * It renders in two SKINS from one layout:
 *   "ui"       the finished product, in the product's own colours
 *   "drawing"  the same boxes as a blueprint, for the hero lens
 *
 * Both skins share every box, padding, gap and border WIDTH; only colours and
 * fills differ. That is what keeps the lens drawing registered to the surface
 * at every width without a single measurement: if you change a size here, it
 * changes in both. Elements the pipeline drawing anchors to carry
 * `data-anchor` (see Pipeline.tsx).
 *
 * Internal story, kept consistent with the rest of the page: the hotel and
 * its rooms are hotel.ts's (the Night Shift draws the night that ends on this
 * screen), rooms 301–303 are the dirty ones (the housekeeping agent and the
 * morning briefing both talk about them), and the folio is room 204's, the
 * guest from the WhatsApp thread.
 *
 * Colours inside the window are the product's own (its #FAFAFA ground, slate
 * #0F172A text and floor-map status colours), not the page's theme.
 */

export type Skin = "ui" | "drawing";

type Status = RoomStatus;

/* The app's floor-map palette (apps/web globals.css --status-*: "available /
   clean = emerald, occupied = blue, dirty = amber, blocked = slate"). */
const ROOM_COLORS: Record<Status, string> = {
  occ: "#3B82F6",
  avail: "#22C55E",
  dirty: AMBER,
  clean: "#22C55E",
  maint: "#94A3B8",
};

const LEGEND: [string, Status][] = [
  ["Available", "avail"],
  ["Occupied", "occ"],
  ["Dirty", "dirty"],
  ["Blocked", "maint"],
];

const KPIS = [
  { label: "OCCUPANCY", value: "87%", delta: "▲ 4%" },
  { label: "ADR", value: "₹4,250", delta: "" },
  { label: "REVPAR", value: "₹3,698", delta: "▲ 6%" },
  { label: "ARRIVALS", value: "12", delta: "" },
];

/* In pipeline order, top to bottom: the guest-facing agent, the one that
   needed an approval, then the one acting on rooms. */
const FEED = [
  { agent: "Front-Office Agent", text: "Pre-arrival check-in sent to 6 guests", chip: "SENT", chipColor: "#3B82F6" },
  { agent: "Revenue Agent", text: "Sat rate raised ₹4,250 → ₹4,900, demand +18%", chip: "APPROVED", chipColor: "#22C55E" },
  { agent: "Housekeeping", text: "Rooms 301-303 prioritised for 2pm arrivals", chip: "RUNNING", chipColor: AMBER },
];

const JAKARTA = "var(--font-jakarta), system-ui, sans-serif";

/** Outlined type for the drawing's larger figures. */
const OUTLINE: CSSProperties = { color: "transparent", WebkitTextStroke: "0.8px var(--schem)" };

export function Dashboard({ skin }: { skin: Skin }) {
  const d = skin === "drawing";
  // ui colour, or the drawing's: full blueprint for structure, faint for copy.
  const ink = (ui: string) => (d ? "var(--schem)" : ui);
  const faint = (ui: string) => (d ? "var(--schem-2)" : ui);
  // A white panel in the product; a faint outline in the drawing. Same 1px.
  const box = (extra: CSSProperties): CSSProperties => ({
    borderRadius: 9,
    ...(d
      ? { border: "1px solid var(--schem-3)", background: "transparent" }
      : { border: "1px solid rgba(15,23,42,0.07)", background: "#FFFFFF" }),
    ...extra,
  });

  return (
    <div
      data-anchor="frame"
      className="relative w-full overflow-hidden text-left"
      style={{
        borderRadius: 12,
        // The window's edge reads off the plate it sits on; the hero lights it.
        border: d ? "1px solid var(--schem)" : "1px solid color-mix(in srgb, var(--tone-fg) 22%, transparent)",
        background: d ? "transparent" : "#FFFFFF",
      }}
    >
      {/* Title bar */}
      <div
        className="flex items-center px-4"
        style={{
          height: 38,
          borderBottom: d ? "1px dashed var(--schem-2)" : "1px solid rgba(15,23,42,0.07)",
          background: d ? "transparent" : "linear-gradient(180deg, #FFFFFF 0%, #F1F5F9 100%)",
        }}
      >
        <div className="flex items-center gap-[7px]" style={{ width: 52 }}>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                ...(d ? { border: "1px solid var(--schem-2)" } : { background: "rgba(15,23,42,0.14)" }),
              }}
            />
          ))}
        </div>
        <div className="flex flex-1 justify-center">
          <div
            data-anchor="pill"
            className="mono-label inline-flex items-center gap-1.5"
            style={{
              height: 21,
              padding: "0 12px",
              borderRadius: 999,
              background: d ? "transparent" : "rgba(15,23,42,0.045)",
              border: d ? "1px dashed var(--schem-2)" : "1px solid rgba(15,23,42,0.06)",
              color: ink("rgba(15,23,42,0.42)"),
              fontSize: "0.62rem",
              letterSpacing: "0.02em",
            }}
          >
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" aria-hidden>
              <rect x="5" y="11" width="14" height="9" rx="2" stroke="currentColor" strokeWidth="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span>clavis.app</span>
          </div>
        </div>
        <div style={{ width: 52 }} />
      </div>

      <div style={{ background: d ? "transparent" : "#FAFAFA", padding: "16px 16px 18px" }}>
        {/* Greeting + live */}
        <div className="mb-4 flex items-center justify-between">
          <div>
            <div className="mono-label" style={{ color: faint("rgba(15,23,42,0.4)"), fontSize: "0.55rem" }}>
              <span data-anchor="tenant">GRAND MARINA · TODAY</span>
            </div>
            <div
              style={{
                fontFamily: JAKARTA,
                fontWeight: 800,
                fontSize: "0.95rem",
                letterSpacing: "-0.02em",
                ...(d ? OUTLINE : { color: "#0F172A" }),
              }}
            >
              Good morning, Aarav
            </div>
          </div>
          <div
            data-anchor="live"
            className="inline-flex items-center gap-1.5"
            style={{
              padding: "3px 9px",
              borderRadius: 999,
              background: d ? "transparent" : "rgba(34,197,94,0.1)",
              outline: d ? "1px dashed var(--schem-2)" : "none",
              outlineOffset: -1,
              fontSize: "0.55rem",
              fontWeight: 600,
              color: ink("#15803D"),
              letterSpacing: "0.08em",
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                ...(d ? { border: "1px solid var(--schem)" } : { background: "#22C55E" }),
              }}
            />
            LIVE
          </div>
        </div>

        {/* KPI tiles: two up on a phone, four from sm */}
        <div data-anchor="kpis" className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {KPIS.map((k) => (
            <div key={k.label} style={box({ padding: "9px 10px" })}>
                <div className="mono-label" style={{ color: faint("rgba(15,23,42,0.4)"), fontSize: "0.5rem" }}>
                  {k.label}
                </div>
                <div
                  style={{
                    fontFamily: JAKARTA,
                    fontWeight: 800,
                    fontSize: "1.05rem",
                    letterSpacing: "-0.02em",
                    fontVariantNumeric: "tabular-nums",
                    lineHeight: 1.1,
                    marginTop: 2,
                    ...(d ? OUTLINE : { color: "#0F172A" }),
                  }}
                >
                  {k.value}
                </div>
                {k.delta && (
                  <div style={{ fontSize: "0.5rem", fontWeight: 600, color: faint("#15803D"), marginTop: 1 }}>
                    {k.delta}
                  </div>
                )}
            </div>
          ))}
        </div>

        {/* Agent feed + room status. On a phone the feed comes first, so the
            pipeline still reads top to bottom. */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1.05fr]">
          {/* Room status */}
          <div data-anchor="rooms" className="order-2 sm:order-1" style={box({})}>
            <div style={{ padding: 10 }}>
              <div className="mb-2.5 flex items-center justify-between">
                <div className="mono-label" style={{ color: faint("rgba(15,23,42,0.45)"), fontSize: "0.5rem" }}>
                  ROOM STATUS
                </div>
                <div className="mono-label" style={{ color: faint("rgba(15,23,42,0.3)"), fontSize: "0.5rem" }}>
                  24 RMS
                </div>
              </div>
              <div className="mb-3 grid grid-cols-8 gap-[5px]">
                {ROOM_STATUS.map((s, i) => (
                  <div
                    key={i}
                    data-anchor={i === 16 ? "r301" : i === 18 ? "r303" : undefined}
                    style={{
                      aspectRatio: "1 / 1",
                      borderRadius: 3,
                      ...(d
                        ? {
                            border: `1px solid ${s === "dirty" ? "var(--schem)" : "var(--schem-3)"}`,
                            backgroundImage:
                              s === "dirty"
                                ? "repeating-linear-gradient(135deg, var(--schem-3) 0 1px, transparent 1px 4px)"
                                : undefined,
                          }
                        : { background: ROOM_COLORS[s], opacity: s === "occ" ? 0.92 : 1 }),
                    }}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-2.5 gap-y-1">
                {LEGEND.map(([label, s]) => (
                  <div key={label} className="inline-flex items-center gap-1">
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 2,
                        ...(d ? { border: "1px solid var(--schem-2)" } : { background: ROOM_COLORS[s] }),
                      }}
                    />
                    <span style={{ fontSize: "0.5rem", color: faint("rgba(15,23,42,0.5)") }}>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Agent feed. The amber left rule is how the product marks AI
              output; the drawing keeps the same 2.5px rule and names it. */}
          <div
            data-anchor="feed"
            className="order-1 sm:order-2"
            style={{
              borderRadius: 9,
              border: d ? "1px solid var(--schem-3)" : "1px solid rgba(245,158,11,0.22)",
              borderLeft: d ? "2.5px solid var(--schem)" : `2.5px solid ${AMBER}`,
              background: d ? "transparent" : "rgba(245,158,11,0.05)",
            }}
          >
            <div style={{ padding: 10 }}>
              <div data-anchor="feedHead" className="mb-2.5 flex items-center gap-1.5">
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    ...(d ? { border: "1px solid var(--schem)" } : { background: AMBER }),
                  }}
                />
                <div className="mono-label" style={{ color: faint("rgba(15,23,42,0.55)"), fontSize: "0.5rem" }}>
                  AGENT FEED
                </div>
              </div>
              <div className="flex flex-col gap-2">
                {FEED.map((f, i) => (
                  <div key={f.text}>
                    <div className="mb-0.5 flex items-center justify-between">
                      <span className="mono-label" style={{ color: faint("rgba(15,23,42,0.45)"), fontSize: "0.46rem" }}>
                        {f.agent}
                      </span>
                      <span
                        data-anchor={`chip${i}`}
                        style={{ fontSize: "0.42rem", fontWeight: 700, letterSpacing: "0.06em", color: ink(f.chipColor) }}
                      >
                        {f.chip}
                      </span>
                    </div>
                    <div style={{ fontSize: "0.6rem", lineHeight: 1.35, color: faint("#1E293B") }}>{f.text}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Room 204's folio, closing: where billing, GST and payment land. */}
        <div
          data-anchor="folio"
          className="mt-2.5 flex items-center gap-2"
          style={box({ padding: "7px 10px" })}
        >
          <span className="mono-label shrink-0" style={{ color: faint("rgba(15,23,42,0.45)"), fontSize: "0.5rem" }}>
            FOLIO · RM 204
          </span>
          <Sep d={d} className="hidden sm:inline" />
          <Item d={d} className="hidden sm:inline">Room · F&amp;B · Laundry</Item>
          <Sep d={d} />
          <Item d={d} anchor="gst">GST invoice</Item>
          <Sep d={d} />
          <Item d={d}>UPI</Item>
          <span
            data-anchor="paid"
            className="ml-auto shrink-0"
            style={{
              padding: "2px 7px",
              borderRadius: 999,
              background: d ? "transparent" : "rgba(34,197,94,0.1)",
              outline: d ? "1px dashed var(--schem-2)" : "none",
              outlineOffset: -1,
              fontSize: "0.42rem",
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: ink("#15803D"),
            }}
          >
            PAID
          </span>
        </div>
      </div>
    </div>
  );
}

function Sep({ d, className }: { d: boolean; className?: string }) {
  return (
    <span aria-hidden className={`shrink-0 ${className ?? ""}`} style={{ fontSize: "0.6rem", color: d ? "var(--schem-3)" : "rgba(15,23,42,0.25)" }}>
      →
    </span>
  );
}

function Item({
  d,
  anchor,
  className,
  children,
}: {
  d: boolean;
  anchor?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      data-anchor={anchor}
      className={`shrink-0 whitespace-nowrap ${className ?? ""}`}
      style={{ fontSize: "0.6rem", color: d ? "var(--schem-2)" : "#1E293B" }}
    >
      {children}
    </span>
  );
}
