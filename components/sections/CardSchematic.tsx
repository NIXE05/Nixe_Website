import type { CSSProperties, ReactNode } from "react";

/**
 * What a Work card's lens sees: the card's own visual as a drawing, laid over
 * it, annotated with what the product is and how it is built.
 *
 * Every label here is checked against the product pages and policies, not
 * written from memory:
 *   Clavis   The dashboard's regions are named the way /clavis's own alt text
 *            names them (the hotel drawn floor by floor with every room
 *            coloured by status, today's arrivals and departures, revenue);
 *            every desk on one record, nothing typed twice, the night audit
 *            at 2 am (/clavis 01); hosted for the hotel (/clavis 03);
 *            Supabase, Razorpay and isolated tenants (/clavis/privacy).
 *            WhatsApp and AI are "next" on /clavis, so neither is drawn.
 *   Pico     Siri and the one-tap check (/pico 02, Quick Capture), the
 *            expression keypad (/pico 01, Entries in seconds), trips on a
 *            globe (/pico 04), SwiftUI and SwiftData with no third-party SDKs,
 *            your own private CloudKit database and no account (/pico 06),
 *            "NIXE server: none" (the /pico hero's lens), iPhone · iOS 26
 *            (/pico's datasheet). Live FX is deliberately not sold as a
 *            feature, so it is not here either.
 *   Regia    Vue 3 · Supabase · Postgres, itemised bills, PDF export (/regia).
 *   Courtsy  Supabase auth/realtime/storage and no analytics SDKs
 *            (/courtsy/privacy), iOS 26+ (/courtsy). Its UI framework is not
 *            stated anywhere, so not here.
 *
 * LAYOUT CONTRACT: every box is drawn with the same classes as the thing it
 * describes in FeaturedProjects (app/styles/daylight.css, 01 · WORK: .wk-win,
 * .wk-phone, .wk-mock, .wk-icon), inside the same well, so it sits exactly on
 * it, hover lift included. The regions inside the Clavis window and the Pico
 * phones are measured from the captures themselves (public/apps/clavis/
 * screens/dashboard.png; public/apps/pico/capture-siri.png, screen-6.png
 * and keypad.png): replace a capture and re-measure its regions.
 *
 * X-ray letters a readout (IMG, BOX, CARD and the size) 5px inside the
 * top-left corner of every image and card it measures, over whatever the
 * drawing has there. So no name sits in the top-left corner of a capture:
 * the sidebar's hangs at its foot and the tab row's reads from the right.
 */

type Featured = { kind: "clavis" | "pico"; spec: string };
type AppPlan = { kind: "app"; left: string[]; right: string[]; spec: string };
type BrowserPlan = { kind: "browser"; flow: string[]; stack: string; spec: string };

export const CARD_PLANS: Record<string, Featured | AppPlan | BrowserPlan> = {
  clavis: { kind: "clavis", spec: "Supabase · Razorpay" },
  pico: { kind: "pico", spec: "iPhone · iOS 26" },
  regia: {
    kind: "browser",
    flow: ["Booking", "Advance", "Itemised bill", "PDF"],
    stack: "Vue 3 · Supabase · Postgres",
    spec: "Live in production",
  },
  courtsy: {
    kind: "app",
    left: ["iOS 26+", "Live scoring"],
    right: ["Supabase", "No analytics SDKs"],
    spec: "Icon · R 26%",
  },
};

/** Callout rows, by how many a side carries. Two a side since the wells
 *  shrank: three wrapped into each other in a 300px well. */
const ROWS: Record<number, number[]> = { 1: [0.5], 2: [0.32, 0.68], 3: [0.3, 0.5, 0.7] };

/** A region of a capture: [left, top, width, height] in % of the screen. */
type Box = [number, number, number, number];

const boxStyle = ([l, t, w, h]: Box): CSSProperties => ({
  position: "absolute",
  left: `${l}%`,
  top: `${t}%`,
  width: `${w}%`,
  height: `${h}%`,
});

/**
 * A name in the drawing, with a shorter form for the narrow wells it would
 * not fit (a phone's, or a card in a two-up row): the long form from `at`
 * up. The class names are spelled out so Tailwind can see them.
 */
type Name = string | { short: string; long: string; at: "sm" | "xl" | "wide" };
const AT = {
  sm: ["sm:hidden", "hidden sm:inline"],
  xl: ["xl:hidden", "hidden xl:inline"],
  wide: ["min-[1440px]:hidden", "hidden min-[1440px]:inline"],
} as const;

function NameText({ name }: { name: Name }) {
  if (typeof name === "string") return <>{name}</>;
  const [short, long] = AT[name.at];
  return (
    <>
      <span className={short}>{name.short}</span>
      <span className={long}>{name.long}</span>
    </>
  );
}

/**
 * Where a region's name sits: under its top-left corner (the default), over
 * its foot, or across its middle from the left or the right. A strip only
 * a few percent of a capture tall (the tab row, the audit line) is 9px on a
 * phone, so a name 6px under its top edge would run through its border.
 */
type LabelAt = "top" | "foot" | "mid" | "mid-end";
const LABEL_AT: Record<LabelAt, CSSProperties> = {
  top: { left: 6, right: 4, top: 6 },
  foot: { left: 6, right: 4, bottom: 5 },
  mid: { left: 6, right: 4, top: "50%", transform: "translateY(-50%)" },
  "mid-end": { left: 6, right: 8, top: "50%", transform: "translateY(-50%)", textAlign: "right" },
};

/** A region outlined, with its name. */
function Region({
  box,
  label,
  at = "top",
  solid = false,
  round = 6,
  children,
}: {
  box: Box;
  label?: Name;
  at?: LabelAt;
  solid?: boolean;
  round?: number | string;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        ...boxStyle(box),
        border: `1px ${solid ? "solid" : "dashed"} var(--schem-2)`,
        borderRadius: round,
      }}
    >
      {label && (
        <span
          className="schem-label absolute overflow-hidden whitespace-nowrap leading-none"
          style={{ ...LABEL_AT[at], fontSize: "0.5rem" }}
        >
          <NameText name={label} />
        </span>
      )}
      {children}
    </div>
  );
}

/* ─── Clavis: the front desk in its window ───────────────────────────────── */

/** The dashboard's regions, measured on the 2400 × 1500 capture. */
const CLAVIS = {
  sidebar: [0.85, 1.4, 16.7, 97.2] as Box,
  tabs: [20.15, 1.45, 56.35, 4.8] as Box,
  hotel: [20, 9.35, 48.6, 51.05] as Box,
  side: [69.75, 9.35, 27.75, 51.05] as Box,
  audit: [20, 62.2, 77.5, 5] as Box,
  charts: [
    [20, 69, 25, 27.4],
    [46.2, 69, 25.05, 27.4],
    [72.45, 69, 25.05, 27.4],
  ] as Box[],
  /** The hotel as drawn on the dashboard: its outline, then the rooms of
   *  floor 2 (16) over floor 1 (8), on a 2.269% pitch. */
  building: [26.5, 26, 38.75, 21.9] as Box,
  rooms: { x0: 26.92, pitch: 2.269, w: 1.92, floors: [[29.1, 5.6, 16], [36.3, 5.7, 8]] as const },
  /** The sidebar's nav rows (Front desk … Analytics), as tick marks. */
  nav: [21, 25, 29, 33, 37, 41.2, 45.2, 49.2, 53.2, 57.2],
};

function ClavisRooms() {
  const { x0, pitch, w, floors } = CLAVIS.rooms;
  const d: string[] = [];
  for (const [top, h, n] of floors) {
    for (let i = 0; i < n; i++) {
      const x = x0 + i * pitch;
      d.push(`M${x} ${top}h${w}v${h}h${-w}Z`);
    }
  }
  const [bl, bt, bw, bh] = CLAVIS.building;
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      fill="none"
      className="absolute inset-0 h-full w-full"
      aria-hidden
    >
      <rect x={bl} y={bt} width={bw} height={bh} stroke="var(--schem-3)" vectorEffect="non-scaling-stroke" />
      <path d={d.join("")} stroke="var(--schem)" vectorEffect="non-scaling-stroke" />
      {CLAVIS.nav.map((y) => (
        <path key={y} d={`M3 ${y}H12`} stroke="var(--schem-3)" vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

function ClavisDrawing() {
  return (
    <div className="wk-win" style={{ borderColor: "var(--schem)", background: "var(--schem-bg)" }}>
      <div className="wk-win-bar" style={{ borderBottom: "1px dashed var(--schem-2)" }}>
        {[0, 1, 2].map((i) => (
          <span key={i} className="wk-win-dot" style={{ boxShadow: "inset 0 0 0 1px var(--schem-2)" }} />
        ))}
        <span className="wk-win-title" style={{ color: "var(--schem)" }}>
          Clavis · Front desk
        </span>
      </div>
      <div className="wk-win-view">
        <ClavisRooms />
        <Region box={CLAVIS.sidebar} label={{ short: "Desks", long: "Every desk", at: "xl" }} at="foot" round={10} />
        <Region
          box={CLAVIS.tabs}
          label={{ short: "Hosted", long: "Hosted · tenants isolated", at: "sm" }}
          at="mid-end"
          round={99}
        />
        <Region
          box={CLAVIS.hotel}
          label={{ short: "Rooms by status", long: "Rooms by status · floor by floor", at: "xl" }}
          round={10}
        />
        <Region box={CLAVIS.side} label={{ short: "Arrivals", long: "Arrivals · departures", at: "wide" }} round={10} />
        <Region box={CLAVIS.audit} label="Night audit · 2 am" at="mid" round={99} />
        {CLAVIS.charts.map((b, i) => (
          <Region key={i} box={b} label={i === 0 ? "Revenue" : undefined} round={10} />
        ))}
        {/* What the screen does not show: how it is built. */}
        <span
          className="schem-label absolute hidden whitespace-nowrap xl:block"
          style={{ left: "21.5%", top: "54.6%", fontSize: "0.5rem" }}
        >
          One record · nothing typed twice
        </span>
      </div>
    </div>
  );
}

/* ─── Pico: three iPhones ────────────────────────────────────────────────── */

type Part = { box: Box; label?: Name; round?: number | string };

/** Each capture's regions, measured on the 1206 × 2622 screens. */
const PICO = {
  /** capture-siri.png (home): what this period has spent, the entry Siri
   *  just logged, and the captured spends waiting for a check. */
  home: [
    { box: [4.1, 21.6, 91.8, 19.3] },
    { box: [4.1, 44.6, 91.8, 11.6], label: "Siri" },
    // "To check" is the screen's own word, for a phone 92px wide.
    { box: [4.1, 60, 91.8, 7.9], label: { short: "To check", long: "One-tap check", at: "sm" } },
  ] as Part[],
  /** screen-6.png (trips): the summary under the globe. */
  trips: [{ box: [4.1, 65.6, 91.8, 18.6] }] as Part[],
  /** The globe on the trips screen: centre and radius, in % of the width. */
  globe: { cx: 50, cy: 35.75, r: 45.4 },
  /** keypad.png, as /pico's own drafted keypad measures it
   *  (app/pico/_components/DraftedDevice.tsx, KEYPAD_UI): the close
   *  control, the Expense / Income / Transfer switch, the amount, the chip
   *  row, the − + C row, the twelve keys and Save. It is a sheet, so it has
   *  no tab bar. */
  keypad: [
    { box: [4.2, 9, 8, 3.7], round: 99 },
    { box: [4.7, 15, 90.6, 3.8], round: 99 },
    { box: [27.9, 23.8, 44.8, 6.2], round: 4 },
    { box: [4.2, 34.4, 18.9, 3.7], round: 99 },
    { box: [25.6, 34.4, 31.6, 3.7], round: 99 },
    { box: [60, 34.4, 17.7, 3.7], round: 99 },
    { box: [80.1, 34.4, 19.9, 3.7], round: "999px 0 0 999px" },
    ...[18.4, 40.8, 63.2].map((x) => ({ box: [x, 41, 18.4, 3.9], round: 99 })),
    ...[45.8, 55.4, 65, 74.6].flatMap((y) => [18.4, 40.8, 63.2].map((x) => ({ box: [x, y, 18.4, 8.5], round: "50%" }))),
    { box: [19.7, 86.7, 60.7, 6.5], round: 99 },
  ] as Part[],
  /** The floating tab bar, the same on both tab screens. */
  tabbar: [4.8, 90.4, 90.4, 7.1] as Box,
};

function PhoneDrawing({
  className,
  regions,
  tabbar = false,
  children,
}: {
  className: string;
  regions: Part[];
  tabbar?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={`wk-phone ${className}`} style={{ border: "1px solid var(--schem)", background: "var(--schem-bg)" }}>
      {regions.map((r, i) => (
        <Region key={i} box={r.box} label={r.label} round={r.round ?? 8} />
      ))}
      {tabbar && <Region box={PICO.tabbar} round={99} />}
      {children}
    </div>
  );
}

/** A note in the well's margin, centred on `y` (% of the well), beside its
 *  leader. Phones have no margin to spare, so it is drawn from sm up. */
function Note({ y, side, children }: { y: number; side: "left" | "right"; children: ReactNode }) {
  return (
    <span
      className="schem-label absolute hidden leading-snug sm:block"
      style={{
        top: `${y}%`,
        transform: "translateY(-50%)",
        width: "10.5%",
        textAlign: side === "left" ? "right" : "left",
        [side]: "1.2%",
      }}
    >
      {children}
    </span>
  );
}

function PicoDrawing() {
  const g = PICO.globe;
  return (
    <>
      {/* Leaders from the margin notes to the phones. */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        fill="none"
        className="absolute inset-0 hidden h-full w-full sm:block"
        aria-hidden
      >
        <g stroke="var(--schem-2)">
          <path d="M12.4 34H15" vectorEffect="non-scaling-stroke" />
          <path d="M12.4 52H15" vectorEffect="non-scaling-stroke" />
          <path d="M87.6 34H85" vectorEffect="non-scaling-stroke" />
          <path d="M87.6 52H85" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
      <Note side="left" y={34}>SwiftUI · SwiftData</Note>
      <Note side="left" y={52}>No account</Note>
      <Note side="right" y={34}>Your private CloudKit DB</Note>
      <Note side="right" y={52}>NIXE server: none</Note>

      <PhoneDrawing className="wk-phone--l" regions={PICO.home} tabbar />
      <PhoneDrawing className="wk-phone--r" regions={PICO.keypad}>
        {/* Named across the gap between the amount and the chips. */}
        <span
          className="schem-label absolute whitespace-nowrap text-center leading-none"
          style={{ left: 0, right: 0, top: "32.2%", transform: "translateY(-50%)", fontSize: "0.5rem" }}
        >
          <NameText name={{ short: "Keypad", long: "Expression keypad", at: "xl" }} />
        </span>
      </PhoneDrawing>
      <PhoneDrawing className="wk-phone--c" regions={PICO.trips} tabbar>
        {/* The globe is a circle on the screen, so it is drawn in the
            screen's own aspect (1206 : 2622). */}
        <svg viewBox="0 0 1206 2622" fill="none" className="absolute inset-0 h-full w-full" aria-hidden>
          <circle
            cx={(g.cx / 100) * 1206}
            cy={(g.cy / 100) * 2622}
            r={(g.r / 100) * 1206}
            stroke="var(--schem)"
            vectorEffect="non-scaling-stroke"
          />
          <ellipse
            cx={(g.cx / 100) * 1206}
            cy={(g.cy / 100) * 2622}
            rx={(g.r / 100) * 1206}
            ry={(g.r / 100) * 1206 * 0.32}
            stroke="var(--schem-3)"
            vectorEffect="non-scaling-stroke"
          />
          <ellipse
            cx={(g.cx / 100) * 1206}
            cy={(g.cy / 100) * 2622}
            rx={(g.r / 100) * 1206 * 0.42}
            ry={(g.r / 100) * 1206}
            stroke="var(--schem-3)"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {/* Between the globe's foot and the summary under it. */}
        <span
          className="schem-label absolute whitespace-nowrap leading-none"
          style={{ left: "7%", top: "61%", transform: "translateY(-50%)", fontSize: "0.5rem" }}
        >
          <NameText name={{ short: "Trips", long: "Trips on a globe", at: "sm" }} />
        </span>
      </PhoneDrawing>
    </>
  );
}

/* ─── Regia and Courtsy: the well's own idiom ───────────────────────────── */

function Callout({ side, text, row }: { side: "left" | "right"; text: string; row: number }) {
  const style: CSSProperties = {
    position: "absolute",
    top: `${row * 100}%`,
    transform: "translateY(-50%)",
    width: "27%",
    textAlign: side === "left" ? "right" : "left",
    // A shade under the lens's usual label size: a small card's well can be
    // 300px wide, and these have to fit beside the icon.
    fontSize: "0.5rem",
    [side]: "4%",
  };
  return (
    <span className="schem-label leading-snug" style={style}>
      {text}
    </span>
  );
}

function Keylines() {
  return (
    <svg viewBox="0 0 100 100" fill="none" className="absolute inset-0 h-full w-full" style={{ overflow: "visible" }}>
      <g stroke="var(--schem-3)">
        <circle cx="50" cy="50" r="40" vectorEffect="non-scaling-stroke" />
        <circle cx="50" cy="50" r="24" vectorEffect="non-scaling-stroke" />
        <rect x="14" y="14" width="72" height="72" vectorEffect="non-scaling-stroke" />
        <path d="M0 0L100 100M100 0L0 100M50 0V100M0 50H100" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}

function AppDrawing({ plan }: { plan: AppPlan }) {
  const left = ROWS[plan.left.length];
  const right = ROWS[plan.right.length];
  return (
    <>
      {/* Leader lines run from each callout to the icon's edge. */}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" className="absolute inset-0 h-full w-full">
        <g stroke="var(--schem-2)">
          {left.map((r) => (
            <path key={`l${r}`} d={`M32 ${r * 100}H${r === 0.5 ? 35 : 37}`} vectorEffect="non-scaling-stroke" />
          ))}
          {right.map((r) => (
            <path key={`r${r}`} d={`M68 ${r * 100}H${r === 0.5 ? 65 : 63}`} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
      </svg>
      {plan.left.map((t, i) => (
        <Callout key={t} side="left" text={t} row={left[i]} />
      ))}
      {plan.right.map((t, i) => (
        <Callout key={t} side="right" text={t} row={right[i]} />
      ))}
      <div className="wk-center">
        <div className="wk-icon" style={{ border: "1px solid var(--schem)" }}>
          <Keylines />
        </div>
      </div>
    </>
  );
}

function BrowserDrawing({ plan, url }: { plan: BrowserPlan; url?: string }) {
  // The flow in two rows of two, so it fits the smallest well (a card on
  // its side, 281px at 1280) and still reads in order.
  const rows = [plan.flow.slice(0, 2), plan.flow.slice(2)];
  return (
    <div className="wk-center">
      <div className="wk-mock" style={{ borderColor: "var(--schem)", background: "var(--schem-bg)" }}>
        <div className="wk-mock-bar" style={{ borderBottom: "1px dashed var(--schem-2)" }}>
          <div className="wk-mock-dots">
            {[0, 1, 2].map((i) => (
              <span key={i} style={{ boxShadow: "inset 0 0 0 1px var(--schem-2)" }} />
            ))}
          </div>
          <div className="flex flex-1 justify-center">
            <span className="wk-mock-url" style={{ border: "1px dashed var(--schem-2)", color: "var(--schem)" }}>
              {url}
            </span>
          </div>
          <div className="w-[30px] flex-none" />
        </div>
        {/* Viewport: the product's own flow instead of its UI. Seated low
            enough that its first step clears the band where X-ray letters
            the view's size, 5 to 20px under its top edge: the view is only
            94px tall in the smallest thumbnail. The padding is inside the
            view's 16:9 box, so the box still matches the finished one. */}
        <div className="wk-mock-view relative flex-col gap-1.5 px-2 pt-3.5 text-center">
          {rows.map((row, r) => (
            <div key={r} className="flex items-center justify-center gap-1">
              {r > 0 && (
                <span className="schem-label" style={{ fontSize: "0.5rem" }} aria-hidden>
                  →
                </span>
              )}
              {row.map((step, i) => (
                <span key={step} className="flex items-center gap-1">
                  <span
                    className="schem-label whitespace-nowrap"
                    style={{ fontSize: "0.5rem", padding: "3px 5px 2px", border: "1px solid var(--schem)" }}
                  >
                    {step}
                  </span>
                  {i < row.length - 1 && (
                    <span className="schem-label" style={{ fontSize: "0.5rem" }} aria-hidden>
                      →
                    </span>
                  )}
                </span>
              ))}
            </div>
          ))}
          <span className="schem-label" style={{ fontSize: "0.5rem", opacity: 0.75 }}>
            {plan.stack}
          </span>
        </div>
      </div>
    </div>
  );
}

export function CardSchematic({
  id,
  name,
  url,
  index,
}: {
  id: string;
  name: string;
  url?: string;
  index: number;
}) {
  const plan = CARD_PLANS[id];
  if (!plan) return null;
  const featured = plan.kind === "clavis" || plan.kind === "pico";
  // Where a smaller card lies on its side (daylight.css, .wk-card--more),
  // its well is a thumbnail the browser window all but fills, and the
  // corner notes would be written across it.
  const corners = plan.kind === "browser" ? "wk-thumb-hide" : "";

  return (
    <div className="absolute inset-0">
      <span className={`schem-label absolute ${corners}`} style={{ right: 16, top: 14 }}>
        Fig. {String(index + 1).padStart(2, "0")} · {name}
      </span>
      {/* Featured wells are filled to the foot by the product, so their
          spec rides at the top, beside the figure's name. */}
      <span
        className={`schem-label absolute ${featured ? "hidden xl:block" : corners}`}
        style={featured ? { left: "50%", top: 14, transform: "translateX(-50%)" } : { left: 16, bottom: 14 }}
      >
        {plan.spec}
      </span>

      {plan.kind === "clavis" && <ClavisDrawing />}
      {plan.kind === "pico" && <PicoDrawing />}
      {plan.kind === "app" && <AppDrawing plan={plan} />}
      {plan.kind === "browser" && <BrowserDrawing plan={plan} url={url} />}
    </div>
  );
}
