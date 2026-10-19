"use client";

import { motion, useInView, useScroll, useTransform, type Variants } from "framer-motion";
import Image from "next/image";
import { useRef, type CSSProperties, type ReactNode } from "react";

import { Plate, PlateInner, SectionHead } from "@/components/Plate";
import { Dimension } from "@/components/schematic/Dimension";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

import { AMBER } from "./brand";
import { DASHBOARD, ID_SCAN, MISTAKES, MISTAKES_KICKER, ROOM_QR, WHATSAPP } from "./content";
import { Horizon, HZ_PAD } from "./Horizon";

/* ─────────────────────────────────────────────────────────────
   The ad spreads: 02 Fewer mistakes, then the four features, each
   shown working. Every spread pairs the claim with the product:
   REAL screens from the Clavis app (public/apps/clavis/screens,
   captured from the "Clavis Test Hotel" demo property, guest names
   covered) captioned "From the app", and DRAWN pieces for what a
   screenshot can't show (a guest's phone, a specimen ID) captioned
   "Illustrative". The WhatsApp chatbot and guest-side QR ordering
   are not in the app yet (content.ts), so they are only ever drawn.

   Sources: the owner's brief (2026-10-19); the Clavis app's README
   module catalog (guest requests auto-route by type to the right
   department; Form C records; inventory), apps/web/src/lib/id-scan.ts
   (zxing reads ID QR codes, Tesseract reads the text, and the photo
   is read on the desk's computer), and the page's own copy (folios
   auto-post room, F&B and laundry; the charge posts to the room).
   The specimen passport is ICAO Doc 9303's public specimen
   (Utopia, a fictional state).
   ───────────────────────────────────────────────────────────── */

const EASE = [0.22, 1, 0.36, 1] as const;
const JAKARTA = "var(--font-jakarta), system-ui, sans-serif";

/** Real screens on light plates: theme-tinted depth, no hairline. */
const SHOT_LIGHT =
  "0 1px 2px color-mix(in srgb, var(--shadow-tint) 6%, transparent), 0 14px 34px color-mix(in srgb, var(--shadow-tint) 10%, transparent), 0 46px 100px -24px color-mix(in srgb, var(--shadow-tint) 20%, transparent)";
/** On night a drop shadow vanishes, so the frame gets a ring and a deep falloff. */
const SHOT_DARK =
  "0 0 0 1px var(--tone-line), 0 44px 110px -30px color-mix(in srgb, var(--shadow-tint) 85%, transparent), 0 14px 34px -16px color-mix(in srgb, var(--shadow-tint) 70%, transparent)";

function Rise({ children, className, style, delay = 0 }: { children: ReactNode; className?: string; style?: CSSProperties; delay?: number }) {
  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.8, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/** "From the app" for a real capture, "Illustrative" for a drawing. */
function Caption({ kind, children, className }: { kind: "app" | "drawn"; children?: ReactNode; className?: string }) {
  return (
    <figcaption className={`mono-label flex items-center gap-2 ${className ?? ""}`} style={{ color: "var(--tone-fg-3)", fontSize: "0.56rem" }}>
      <span
        aria-hidden
        className="inline-block size-[6px] rounded-full"
        style={kind === "app" ? { background: "var(--th-accent)" } : { border: "1px dashed var(--schem)" }}
      />
      {kind === "app" ? "From the app" : "Illustrative"}
      {children ? <span style={{ color: "var(--tone-fg-4)" }}>· {children}</span> : null}
    </figcaption>
  );
}

function AppShot({
  src,
  alt,
  dark,
  sizes,
  width = 2400,
  height = 1500,
  radius = 14,
}: {
  src: string;
  alt: string;
  dark?: boolean;
  sizes: string;
  width?: number;
  height?: number;
  radius?: number;
}) {
  return (
    <div className="overflow-hidden" style={{ borderRadius: radius, boxShadow: dark ? SHOT_DARK : SHOT_LIGHT, background: "#F2F1EE" }}>
      <Image src={src} alt={alt} width={width} height={height} sizes={sizes} className="block h-auto w-full" />
    </div>
  );
}

function Body({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-[48ch] leading-relaxed" style={{ fontSize: "clamp(1.05rem, 1.3vw, 1.18rem)", color: "var(--tone-fg-2)" }}>
      {children}
    </p>
  );
}

function Points({ items }: { items: readonly { label: string; text: string }[] }) {
  return (
    <ul className="m-0 mt-10 list-none p-0">
      {items.map((p, i) => (
        <Rise key={p.label} delay={0.08 * i}>
          <li className="grid grid-cols-1 gap-1.5 py-5 sm:grid-cols-[13rem_1fr] sm:gap-6" style={{ borderTop: "1px solid var(--tone-line)" }}>
            <span className="mono-label" style={{ color: "var(--schem)", fontSize: "0.62rem", paddingTop: 3 }}>
              {p.label}
            </span>
            <span style={{ fontSize: "1rem", lineHeight: 1.55, color: "var(--tone-fg)" }}>{p.text}</span>
          </li>
        </Rise>
      ))}
    </ul>
  );
}

/* ─── 02 · Fewer mistakes (bone) ──────────────────────────────────────────
   Each habit is struck out the way a draughtsman strikes a superseded note:
   a construction line drawn through it (cl-strike, clavis.css), and the
   fix inked beside it. */

function MistakeRow({ before, after, i }: { before: string; after: string; i: number }) {
  const ref = useRef<HTMLLIElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -90px 0px" });
  return (
    <li
      ref={ref}
      className={`grid grid-cols-1 items-start gap-4 py-8 md:grid-cols-[3.5rem_1fr_4.5rem_1.15fr] md:gap-8 md:py-10 ${seen ? "is-on" : ""}`}
      style={{ borderTop: "1px solid var(--tone-line)" }}
    >
      <span className="mono-label hidden md:block" style={{ color: "var(--tone-fg-4)", fontSize: "0.58rem", paddingTop: 6 }}>
        {String(i + 1).padStart(2, "0")}
      </span>
      <div>
        <span className="mono-label mb-2 block" style={{ color: "var(--tone-fg-4)", fontSize: "0.54rem" }}>
          Before
        </span>
        <span className="cl-strike" style={{ fontSize: "clamp(1.02rem, 1.25vw, 1.15rem)", lineHeight: 1.5, color: "var(--tone-fg-3)" }}>
          {before}
        </span>
      </div>
      <span aria-hidden className="cl-arrow hidden md:block" />
      <div>
        <span className="mono-label mb-2 block" style={{ color: "var(--schem)", fontSize: "0.54rem" }}>
          With Clavis
        </span>
        <span
          className="cl-ink block"
          style={{
            fontFamily: JAKARTA,
            fontSize: "clamp(1.25rem, 1.9vw, 1.7rem)",
            fontWeight: 700,
            letterSpacing: "-0.02em",
            lineHeight: 1.18,
            color: "var(--tone-fg)",
          }}
        >
          {after}
        </span>
      </div>
    </li>
  );
}

export function ClavisFewerMistakes() {
  return (
    <Plate id="fewer-mistakes" tone="bone" index="02" style={{ paddingBottom: HZ_PAD }}>
      {/* Dusk: the WhatsApp spread below is the hotel at night. */}
      <Horizon edge="bottom" light="dusk" />
      <PlateInner>
        <SectionHead
          index="02"
          label="Fewer mistakes"
          headline={["Fewer mistakes.", "By design."]}
          kicker={MISTAKES_KICKER}
          className="mb-12 md:mb-16"
        />
        <ol className="m-0 list-none p-0">
          {MISTAKES.map((m, i) => (
            <MistakeRow key={m.after} before={m.before} after={m.after} i={i} />
          ))}
        </ol>
        <div aria-hidden style={{ borderTop: "1px solid var(--tone-line)" }} />
      </PlateInner>
    </Plate>
  );
}

/* ─── 03 · WhatsApp (night) ───────────────────────────────────────────────
   The conversation is drawn (the chatbot isn't in the app yet); the board
   behind it is the app's own housekeeping screen, where a guest's request
   lands as a ticket. The WhatsApp chrome keeps WhatsApp's colours: it
   depicts WhatsApp. */

const CHAT_SEQ: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.62, delayChildren: 0.25 } } };
const CHAT_ITEM: Variants = {
  hidden: { opacity: 0, y: 12, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.42, ease: EASE } },
};

function Bubble({ side, time, children }: { side: "in" | "out"; time: string; children: ReactNode }) {
  const out = side === "out";
  return (
    <motion.div
      variants={CHAT_ITEM}
      style={{
        alignSelf: out ? "flex-end" : "flex-start",
        maxWidth: "84%",
        background: out ? "#DCF8C6" : "#FFFFFF",
        borderRadius: 10,
        borderTopRightRadius: out ? 2 : 10,
        borderTopLeftRadius: out ? 10 : 2,
        padding: "7px 10px 5px",
        fontSize: "0.82rem",
        lineHeight: 1.42,
        color: "#0F172A",
        boxShadow: "0 1px 1px rgba(10,10,10,0.08)",
      }}
    >
      {children}
      <span className="block text-right" style={{ fontSize: "0.6rem", marginTop: 2, color: "rgba(15,23,42,0.45)" }}>
        {time}
        {out ? " ✓✓" : ""}
      </span>
    </motion.div>
  );
}

function Ticket({ children, done }: { children: ReactNode; done?: boolean }) {
  return (
    <motion.div
      variants={CHAT_ITEM}
      className="mono-label flex items-center gap-2 self-center px-3 py-1.5"
      style={{
        fontSize: "0.52rem",
        borderRadius: 999,
        background: done ? "rgba(15,23,42,0.06)" : "#FFF7E6",
        border: `1px solid ${done ? "rgba(15,23,42,0.12)" : "rgba(245,158,11,0.45)"}`,
        color: done ? "rgba(15,23,42,0.55)" : "#92400E",
      }}
    >
      <span aria-hidden className="size-[6px] rounded-full" style={{ background: done ? "#16A34A" : AMBER }} />
      {children}
    </motion.div>
  );
}

function ChatDemo() {
  const reduced = useReducedMotionSafe();
  return (
    <div className="w-full max-w-[360px] overflow-hidden" style={{ borderRadius: 22, boxShadow: SHOT_DARK }}>
      <div className="flex items-center gap-3 px-4" style={{ height: 58, background: "#075E54" }}>
        <div className="flex shrink-0 items-center justify-center" style={{ width: 34, height: 34, borderRadius: "50%", background: "#FFFFFF" }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: AMBER }} />
        </div>
        <div className="flex-1">
          <div style={{ color: "#FFFFFF", fontWeight: 600, fontSize: "0.86rem", lineHeight: 1.2 }}>Grand Marina · Front desk</div>
          <div style={{ color: "rgba(255,255,255,0.72)", fontSize: "0.68rem" }}>online</div>
        </div>
      </div>
      <motion.div
        className="flex flex-col gap-2.5 px-3.5 py-4"
        style={{ background: "#E9E2D8", minHeight: 392 }}
        variants={CHAT_SEQ}
        initial={reduced ? "show" : "hidden"}
        whileInView="show"
        viewport={{ once: true, margin: "-80px" }}
      >
        <Bubble side="in" time="07:58">Hi! What time is breakfast?</Bubble>
        <Bubble side="out" time="07:58">
          Good morning! Breakfast is 7 to 10:30 in the restaurant, ground floor. ☕
        </Bubble>
        <Ticket done>Answered automatically</Ticket>
        <Bubble side="in" time="08:02">Could we get two extra towels in 304?</Bubble>
        <Bubble side="out" time="08:02">On its way. Housekeeping has it as ticket #418.</Bubble>
        <Ticket>Ticket #418 · Housekeeping · Room 304</Ticket>
        <Bubble side="in" time="08:09">Got them, thank you!</Bubble>
        <Ticket done>#418 closed · 7 min</Ticket>
      </motion.div>
    </div>
  );
}

export function ClavisWhatsApp() {
  return (
    <Plate id="whatsapp" tone="night" index="03" className="overflow-hidden">
      <PlateInner>
        <SectionHead
          index="03"
          label="WhatsApp"
          headline={["Your front desk,", "on WhatsApp."]}
          kicker={WHATSAPP.kicker}
          className="mb-14 md:mb-20"
        />
        <div className="grid grid-cols-1 items-start gap-16 lg:grid-cols-[0.95fr_1.05fr] lg:gap-20">
          <div>
            <Rise>
              <Body>{WHATSAPP.body}</Body>
            </Rise>
            <Points items={WHATSAPP.points} />
          </div>

          {/* The guest's side in front, the hotel's side behind it. */}
          <div className="relative">
            <Rise delay={0.1} className="lg:pl-24">
              <figure className="m-0">
                <AppShot
                  src="/apps/clavis/screens/housekeeping.png"
                  alt="The Clavis housekeeping board: 24 room cards coloured by status, with a guest's cleaning request flagged at the top."
                  dark
                  sizes="(min-width: 1024px) 560px, 92vw"
                />
                <Caption kind="app" className="mt-3 justify-end">
                  Housekeeping · a guest&apos;s request, flagged
                </Caption>
              </figure>
            </Rise>
            <Rise delay={0.25} className="relative -mt-10 flex justify-center sm:-mt-24 lg:absolute lg:-left-10 lg:top-16 lg:mt-0 lg:block">
              <figure className="m-0">
                <div
                  role="img"
                  aria-label="Illustrative WhatsApp chat: a guest asks for breakfast hours and gets an instant answer, then asks for towels; the request becomes housekeeping ticket 418 and is closed seven minutes later."
                >
                  <div aria-hidden>
                    <ChatDemo />
                  </div>
                </div>
                <Caption kind="drawn" className="mt-3">
                  The guest&apos;s side
                </Caption>
              </figure>
            </Rise>
          </div>
        </div>
      </PlateInner>
    </Plate>
  );
}

/* ─── 04 · Room QR (paper) ────────────────────────────────────────────────
   The card and the guest's phone are drawn (guest-side ordering isn't in the
   app yet); the order list is the app's own F&B screen with a room-service
   order on it. */

/** A printed card: physical, so it stays black on white on any plate. The
 *  pattern is a drawing of a QR (three finders and a field), not a code. */
function QrCard() {
  const N = 21;
  const cells: boolean[] = [];
  let s = 7;
  for (let i = 0; i < N * N; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    cells.push((s >> 16) % 2 === 0);
  }
  const finder = (x: number, y: number) => x < 7 && y < 7;
  const isFinder = (x: number, y: number) => finder(x, y) || finder(N - 1 - x, y) || finder(x, N - 1 - y);
  const finderOn = (x: number, y: number) => {
    const fx = x < 7 ? x : N - 1 - x;
    const fy = y < 7 ? y : N - 1 - y;
    const d = Math.max(Math.abs(fx - 3), Math.abs(fy - 3));
    return d !== 2;
  };
  return (
    <div className="flex w-[220px] flex-col items-center px-6 pb-6 pt-5" style={{ background: "#FFFFFF", borderRadius: 16, boxShadow: SHOT_LIGHT }}>
      <span className="mono-label mb-1" style={{ color: "rgba(10,10,10,0.5)", fontSize: "0.5rem" }}>
        Grand Marina
      </span>
      <span style={{ fontFamily: JAKARTA, fontWeight: 800, fontSize: "1.05rem", color: "#0A0A0A", letterSpacing: "-0.02em" }}>Room 304</span>
      <svg viewBox={`0 0 ${N} ${N}`} width="150" height="150" className="my-4" shapeRendering="crispEdges" aria-hidden>
        {cells.map((on, i) => {
          const x = i % N;
          const y = Math.floor(i / N);
          const lit = isFinder(x, y) ? finderOn(x, y) : on;
          return lit ? <rect key={i} x={x} y={y} width="1" height="1" fill="#0A0A0A" /> : null;
        })}
      </svg>
      <span className="mono-label text-center" style={{ color: "#0A0A0A", fontSize: "0.56rem" }}>
        Scan to order · housekeeping
      </span>
      <span className="mt-2 inline-flex items-center gap-1.5" style={{ fontSize: "0.6rem", color: "rgba(10,10,10,0.5)" }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: AMBER }} /> Clavis
      </span>
    </div>
  );
}

function MenuPhone() {
  const reduced = useReducedMotionSafe();
  const items = [
    { name: "Masala dosa", price: "₹180", on: true },
    { name: "Veg fried rice", price: "₹220", on: true },
    { name: "Filter coffee", price: "₹60", on: false },
  ];
  return (
    <div className="w-[250px] overflow-hidden" style={{ borderRadius: 26, background: "#FFFFFF", boxShadow: SHOT_LIGHT, border: "6px solid #111" }}>
      <div className="px-4 pb-3 pt-4" style={{ borderBottom: "1px solid #EEE" }}>
        <div className="mono-label" style={{ color: "rgba(10,10,10,0.45)", fontSize: "0.48rem" }}>
          Room 304 · In-room
        </div>
        <div style={{ fontFamily: JAKARTA, fontWeight: 800, fontSize: "0.98rem", color: "#0A0A0A" }}>What can we get you?</div>
        <div className="mt-2.5 flex gap-1.5">
          {["Food", "Housekeeping", "Laundry"].map((t, i) => (
            <span
              key={t}
              className="px-2.5 py-1"
              style={{
                fontSize: "0.62rem",
                borderRadius: 999,
                background: i === 0 ? "#0F172A" : "#F1F1F1",
                color: i === 0 ? "#FFFFFF" : "rgba(10,10,10,0.6)",
              }}
            >
              {t}
            </span>
          ))}
        </div>
      </div>
      <div className="px-4 py-2">
        {items.map((it) => (
          <div key={it.name} className="flex items-center justify-between py-2.5" style={{ borderBottom: "1px solid #F3F3F3" }}>
            <div>
              <div style={{ fontSize: "0.78rem", color: "#0A0A0A", fontWeight: 600 }}>{it.name}</div>
              <div style={{ fontSize: "0.68rem", color: "rgba(10,10,10,0.5)" }}>{it.price}</div>
            </div>
            <span
              className="flex size-6 items-center justify-center"
              style={{ borderRadius: 8, background: it.on ? AMBER : "#F1F1F1", color: it.on ? "#FFFFFF" : "#0A0A0A", fontSize: "0.8rem", fontWeight: 700 }}
            >
              {it.on ? "1" : "+"}
            </span>
          </div>
        ))}
      </div>
      <div className="px-4 pb-4 pt-1">
        <div className="flex items-center justify-center py-2.5" style={{ borderRadius: 12, background: "#0F172A", color: "#FFFFFF", fontSize: "0.72rem", fontWeight: 600 }}>
          Place order · ₹400
        </div>
        <motion.div
          className="mono-label mt-2.5 flex items-center justify-center gap-1.5"
          style={{ fontSize: "0.48rem", color: "#92400E" }}
          initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5, delay: 0.9, ease: EASE }}
        >
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: AMBER }} /> Sent · kitchen ticket raised
        </motion.div>
      </div>
    </div>
  );
}

export function ClavisRoomQR() {
  return (
    <Plate id="room-qr" tone="paper" index="04" style={{ paddingTop: HZ_PAD }}>
      {/* Dawn after the WhatsApp night. */}
      <Horizon edge="top" light="dawn" />
      <PlateInner>
        <SectionHead
          index="04"
          label="Room QR"
          headline={["Scan. Order.", "Sorted."]}
          kicker={ROOM_QR.kicker}
          className="mb-14 md:mb-20"
        />
        <div className="grid grid-cols-1 items-center gap-16 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <Rise className="relative flex justify-center">
            <figure className="m-0">
              <div
                role="img"
                aria-label="Illustrative: a QR card for Room 304, and the guest's phone after scanning it, with an in-room menu and an order being placed."
                className="relative flex items-end justify-center gap-0"
              >
                <div aria-hidden className="relative z-10 -mr-8 mb-10 hidden sm:block" style={{ transform: "rotate(-4deg)" }}>
                  <QrCard />
                </div>
                <div aria-hidden className="relative z-20">
                  <MenuPhone />
                </div>
              </div>
              <Caption kind="drawn" className="mt-5 justify-center">
                In the room
              </Caption>
            </figure>
          </Rise>
          <div>
            <Rise>
              <Body>{ROOM_QR.body}</Body>
            </Rise>
            <ol className="m-0 mt-10 grid list-none grid-cols-2 gap-x-8 gap-y-8 p-0">
              {ROOM_QR.steps.map((s, i) => (
                <Rise key={s.num} delay={0.08 * i}>
                  <li className="pt-5" style={{ borderTop: "1px solid var(--tone-line)" }}>
                    <div className="mono-label mb-3" style={{ color: "var(--schem)", fontSize: "0.58rem" }}>
                      {s.num} · {s.title}
                    </div>
                    <p style={{ fontSize: "0.97rem", lineHeight: 1.55, color: "var(--tone-fg-2)" }}>{s.text}</p>
                  </li>
                </Rise>
              ))}
            </ol>
          </div>
        </div>

        <Rise className="mt-20 md:mt-28">
          <figure className="m-0">
            <AppShot
              src="/apps/clavis/screens/fnb-orders.png"
              alt="The Clavis F&B orders screen with a room-service order from Room 1002: dosa and veg fried rice, ₹578."
              width={2400}
              height={825}
              sizes="(min-width: 1440px) 1360px, 94vw"
            />
            <Caption kind="app" className="mt-3">
              F&amp;B orders · a room-service order from Room 1002
            </Caption>
          </figure>
        </Rise>
      </PlateInner>
    </Plate>
  );
}

/* ─── 05 · The dashboard (bone) ───────────────────────────────────────────
   "Work doesn't have to feel like Excel", acted out by the scroll: a
   spreadsheet that has stopped responding is wiped away by a scan line and
   the real Clavis dashboard is under it. Transforms only (the Horizon
   slider: a clipped box translated one way, its picture the other), so
   the reveal costs no repaint and no layout read. */

function Spreadsheet() {
  const cols = ["", "A", "B", "C", "D", "E", "F"];
  const head = ["", "Room", "Guest", "In", "Out", "Rate", "Paid?"];
  const rows = [
    ["101", "R. Kumar", "14/10", "16/10", "3700", "yes"],
    ["102", "", "15/10", "", "=C3*1.18", "#VALUE!"],
    ["103", "walk-in??", "15/10", "17/10", "3,700", "ask Ravi"],
    ["104", "S. Iyer", "16/10", "16/10", "#REF!", "no"],
    ["105", "", "", "", "", ""],
    ["106", "Mehta family", "17/10", "19/10", "=VLOOKUP(B7,", "#N/A"],
    ["107", "R. Kumar", "17/10", "18/10", "3700", "?"],
    ["108", "", "18/10", "", "", "see register"],
    ["109", "corporate", "18/10", "21/10", "3200", "#N/A"],
    ["110", "", "", "", "", ""],
  ];
  return (
    <div className="absolute inset-0 flex flex-col" style={{ background: "#FFFFFF", fontFamily: "var(--font-jetbrains), ui-monospace, monospace" }}>
      <div className="flex items-center gap-2 px-4" style={{ height: "7%", minHeight: 26, background: "#E9E9E9", borderBottom: "1px solid #CFCFCF" }}>
        <span className="truncate" style={{ fontSize: "clamp(0.5rem, 0.95vw, 0.75rem)", color: "#444" }}>
          rooms_FINAL_v3 (2).xlsx <span style={{ color: "#999" }}>(Not Responding)</span>
        </span>
        <span className="ml-auto inline-block size-3 animate-spin rounded-full" style={{ border: "2px solid #BBB", borderTopColor: "transparent" }} />
      </div>
      <div className="grid flex-1" style={{ gridTemplateColumns: "6% 10% 22% 13% 13% 18% 18%", gridAutoRows: "1fr" }}>
        {[cols, head, ...rows.map((r, i) => [String(i + 3), ...r])].flatMap((r, ri) =>
          r.map((c, ci) => (
            <span
              key={`${ri}-${ci}`}
              className="truncate px-1.5"
              style={{
                display: "flex",
                alignItems: "center",
                fontSize: "clamp(0.42rem, 0.82vw, 0.68rem)",
                borderRight: "1px solid #E1E1E1",
                borderBottom: "1px solid #E1E1E1",
                background: ri === 0 || ci === 0 ? "#F3F3F3" : ri === 1 ? "#FAFAFA" : "#FFFFFF",
                color: /#|\?/.test(c) ? "#C2410C" : ri === 0 || ci === 0 ? "#888" : "#333",
                fontWeight: ri === 1 ? 700 : 400,
              }}
            >
              {ri === 0 ? cols[ci] : c}
            </span>
          )),
        )}
      </div>
    </div>
  );
}

function ExcelToClavis() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotionSafe();
  // The wipe runs once the spreadsheet is (nearly) all on screen, so it is
  // seen frozen before the scan line takes it away.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 32%", "start -12%"] });
  const outer = useTransform(scrollYProgress, [0, 1], ["-100%", "0%"]);
  const inner = useTransform(scrollYProgress, [0, 1], ["100%", "0%"]);
  const label = useTransform(scrollYProgress, [0.75, 1], [0, 1]);
  return (
    <figure className="m-0">
      <div ref={ref} className="relative mx-auto w-full max-w-[1180px]">
        <Dimension axis="h" label="Same desk · same morning" style={{ left: 0, right: 0, top: -30 }} />
        <div className="relative overflow-hidden" style={{ aspectRatio: "16 / 10", borderRadius: 16, boxShadow: SHOT_LIGHT, background: "#FFFFFF" }}>
          {!reduced && (
            <div aria-hidden>
              <Spreadsheet />
            </div>
          )}
          <motion.div className="absolute inset-0 overflow-hidden" style={reduced ? undefined : { x: outer }}>
            <motion.div className="absolute inset-0" style={reduced ? undefined : { x: inner }}>
              <Image
                src="/apps/clavis/screens/dashboard.png"
                alt="The Clavis front-desk dashboard: the hotel drawn floor by floor with every room coloured by status, today's arrivals, departures and rooms to clean, the night audit's 1 am run, and revenue, occupancy and arrivals charts."
                fill
                sizes="(min-width: 1280px) 1180px, 94vw"
                className="object-cover object-top"
              />
            </motion.div>
          </motion.div>
          {!reduced && (
            <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ x: outer }}>
              <span className="cl-scanline absolute bottom-0 right-0 top-0" />
            </motion.div>
          )}
        </div>
      </div>
      <div className="mx-auto mt-3 flex max-w-[1180px] flex-wrap items-center justify-between gap-2">
        <Caption kind="app">Front desk dashboard · Clavis Test Hotel</Caption>
        {!reduced && (
          <motion.span className="mono-label" style={{ opacity: label, color: "var(--tone-fg-4)", fontSize: "0.56rem" }}>
            Scroll back up to see the spreadsheet
          </motion.span>
        )}
      </div>
    </figure>
  );
}

export function ClavisDashboard() {
  return (
    <Plate id="dashboard" tone="bone" index="05" style={{ paddingBottom: HZ_PAD }}>
      {/* Dusk again: ID scan and the Night Shift are nights. */}
      <Horizon edge="bottom" light="dusk" />
      <PlateInner>
        <SectionHead
          index="05"
          label="The dashboard"
          headline={["Work doesn't have to", "feel like Excel."]}
          kicker={DASHBOARD.kicker}
          className="mb-10 md:mb-14"
        />
        <Rise className="mb-20 md:mb-24">
          <Body>{DASHBOARD.body}</Body>
        </Rise>

        <ExcelToClavis />

        <div className="mt-20 grid grid-cols-1 gap-8 sm:grid-cols-3 md:mt-28">
          {DASHBOARD.strip.map((s, i) => (
            <Rise key={s.src} delay={0.08 * i}>
              <figure className="m-0">
                <AppShot src={s.src} alt={s.alt} sizes="(min-width: 640px) 32vw, 92vw" radius={10} />
                <Caption kind="app" className="mt-3">
                  {s.label}
                </Caption>
              </figure>
            </Rise>
          ))}
        </div>
      </PlateInner>
    </Plate>
  );
}

/* ─── 06 · ID scan (night) ────────────────────────────────────────────────
   A specimen passport (ICAO 9303's, of the fictional state of Utopia) is
   read under an amber scan line, and its fields fill the check-in form and
   Form C. Drawn: a real guest's ID never goes on a website. */

const MRZ = ["P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<", "L898902C36UTO7408122F1204159ZE184226B<<<<<10"];

function SpecimenPassport({ on }: { on: boolean }) {
  return (
    <div
      className="relative w-full max-w-[440px] overflow-hidden"
      style={{
        aspectRatio: "125 / 88",
        borderRadius: 14,
        background: "repeating-radial-gradient(circle at 30% 120%, #F4F1E8 0 6px, #EFEBDF 6px 7px)",
        boxShadow: SHOT_DARK,
        color: "#1F2A44",
      }}
    >
      <div className="flex items-center justify-between px-[5%] pt-[4%]">
        <span className="mono-label" style={{ fontSize: "clamp(0.42rem, 0.8vw, 0.56rem)", color: "#3B4A6B" }}>
          Passport · Utopia
        </span>
        <span className="mono-label" style={{ fontSize: "clamp(0.42rem, 0.8vw, 0.56rem)", color: "#3B4A6B" }}>
          Type P · UTO
        </span>
      </div>
      <div className="grid grid-cols-[30%_1fr] gap-[5%] px-[5%] pt-[4%]">
        <div className="relative" style={{ aspectRatio: "3 / 4", borderRadius: 6, background: "#D9D4C6", overflow: "hidden" }}>
          <svg viewBox="0 0 30 40" className="absolute inset-0 h-full w-full" aria-hidden>
            <circle cx="15" cy="15" r="7" fill="#B9B2A1" />
            <path d="M3 40c1-9 6-13 12-13s11 4 12 13z" fill="#B9B2A1" />
          </svg>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-[6%]" style={{ fontSize: "clamp(0.48rem, 0.95vw, 0.7rem)" }}>
          {[
            ["Surname", "ERIKSSON"],
            ["Given names", "ANNA MARIA"],
            ["Nationality", "UTOPIAN"],
            ["Date of birth", "12 AUG 74"],
            ["Sex", "F"],
            ["Passport no.", "L898902C3"],
          ].map(([k, v]) => (
            <div key={k}>
              <div style={{ fontSize: "0.85em", color: "#6B7590" }}>{k}</div>
              <div style={{ fontWeight: 700, letterSpacing: "0.02em" }}>{v}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="absolute inset-x-[5%] bottom-[6%]" style={{ fontFamily: "var(--font-jetbrains), ui-monospace, monospace", fontSize: "clamp(0.4rem, 0.86vw, 0.66rem)", letterSpacing: "0.06em", lineHeight: 1.5, color: "#1F2A44" }}>
        {MRZ.map((l) => (
          <div key={l} className="truncate">
            {l}
          </div>
        ))}
      </div>
      {/* SPECIMEN, across the page as on the real thing */}
      <span
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 select-none"
        style={{
          transform: "translate(-50%, -50%) rotate(-18deg)",
          fontFamily: JAKARTA,
          fontWeight: 800,
          fontSize: "clamp(1.6rem, 4.4vw, 3.2rem)",
          letterSpacing: "0.12em",
          color: "rgba(180, 83, 9, 0.16)",
        }}
      >
        SPECIMEN
      </span>
      {/* The reader's line: one pass, top to bottom (clavis.css) */}
      <span aria-hidden className={`cl-beam ${on ? "is-on" : ""}`} />
    </div>
  );
}

const FORM_SEQ: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.16, delayChildren: 1.5 } } };
const FORM_ITEM: Variants = { hidden: { opacity: 0, x: -8 }, show: { opacity: 1, x: 0, transition: { duration: 0.35, ease: EASE } } };

function FilledForm() {
  const reduced = useReducedMotionSafe();
  const fields = [
    ["Guest name", "Anna Maria Eriksson"],
    ["Date of birth", "12 Aug 1974"],
    ["Sex", "Female"],
    ["Nationality", "Utopian (UTO)"],
    ["ID document", "Passport · L898902C3"],
  ];
  return (
    <motion.div
      className="w-full max-w-[380px]"
      style={{ background: "#FFFFFF", borderRadius: 16, boxShadow: SHOT_DARK, padding: "20px 22px 22px", color: "#0F172A" }}
      variants={FORM_SEQ}
      initial={reduced ? "show" : "hidden"}
      whileInView="show"
      viewport={{ once: true, margin: "-80px" }}
    >
      <div className="mb-4 flex items-center justify-between">
        <span className="mono-label" style={{ fontSize: "0.56rem", color: "rgba(15,23,42,0.55)" }}>
          Check-in · Room 304
        </span>
        <span className="mono-label flex items-center gap-1.5" style={{ fontSize: "0.5rem", color: "#92400E" }}>
          <span style={{ width: 6, height: 6, borderRadius: "50%", background: AMBER }} /> Read from ID
        </span>
      </div>
      {fields.map(([k, v]) => (
        <motion.div key={k} variants={FORM_ITEM} className="flex items-baseline justify-between gap-4 py-2" style={{ borderTop: "1px solid #EEF0F3" }}>
          <span style={{ fontSize: "0.74rem", color: "rgba(15,23,42,0.5)" }}>{k}</span>
          <span style={{ fontSize: "0.86rem", fontWeight: 600 }}>{v}</span>
        </motion.div>
      ))}
      <motion.div variants={FORM_ITEM} className="mt-4 flex items-center justify-between gap-3 px-3 py-2.5" style={{ borderRadius: 10, background: "#FFF7E6", border: "1px solid rgba(245,158,11,0.45)" }}>
        <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#92400E" }}>Form C · filled from the same scan</span>
        <span className="flex size-5 items-center justify-center" style={{ borderRadius: 999, background: AMBER, color: "#FFFFFF", fontSize: "0.7rem", fontWeight: 800 }}>
          ✓
        </span>
      </motion.div>
    </motion.div>
  );
}

function ScanDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const on = useInView(ref, { once: true, margin: "0px 0px -120px 0px" });
  return (
    <div ref={ref} className="relative flex flex-col items-center gap-6 lg:block">
      <div className="relative flex w-full justify-center lg:block lg:w-[74%]">
        <SpecimenPassport on={on} />
      </div>
      <div className="relative flex w-full justify-center lg:absolute lg:-bottom-20 lg:-right-4 lg:block lg:w-[52%]">
        <FilledForm />
      </div>
    </div>
  );
}

export function ClavisIdScan() {
  return (
    <Plate id="id-scan" tone="night" index="06" className="overflow-hidden">
      <PlateInner>
        <SectionHead
          index="06"
          label="ID scan"
          headline={["One scan.", "Every detail."]}
          kicker={ID_SCAN.kicker}
          className="mb-14 md:mb-20"
        />
        <div className="grid grid-cols-1 items-start gap-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-20">
          <figure className="m-0 pb-0 lg:pb-28">
            <div
              role="img"
              aria-label="Illustrative: a specimen passport is read under a scan line, and the guest's name, date of birth, sex, nationality and passport number fill the check-in form and Form C."
            >
              <div aria-hidden>
                <ScanDemo />
              </div>
            </div>
            <Caption kind="drawn" className="mt-6">
              A specimen passport · ICAO&apos;s fictional Utopia
            </Caption>
          </figure>
          <div>
            <Rise>
              <Body>{ID_SCAN.body}</Body>
            </Rise>
            <Rise delay={0.1}>
              <p className="mono-label mt-8 flex items-start gap-2.5" style={{ color: "var(--schem)", fontSize: "0.6rem", lineHeight: 1.7 }}>
                <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden style={{ flex: "none", marginTop: 1 }}>
                  <rect x="1" y="6" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" />
                  <path d="M3.5 6V4a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" />
                </svg>
                {ID_SCAN.privacy}
              </p>
            </Rise>
            <Rise delay={0.18} className="mt-12">
              <figure className="m-0">
                <AppShot
                  src="/apps/clavis/screens/compliance.png"
                  alt="The Clavis compliance screen: periodic filings with their due dates and status, and Form C / FRRO tracked per event."
                  dark
                  sizes="(min-width: 1024px) 480px, 92vw"
                  radius={10}
                />
                <Caption kind="app" className="mt-3">
                  Compliance · Form C tracked with every filing
                </Caption>
              </figure>
            </Rise>
          </div>
        </div>
      </PlateInner>
    </Plate>
  );
}
