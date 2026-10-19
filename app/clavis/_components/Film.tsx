"use client";

import { motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import Image from "next/image";
import { useRef } from "react";

import { Plate, PlateInner } from "@/components/Plate";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

import { Bubble, Caption, TicketChip, WaHeader } from "./parts";

/* ─────────────────────────────────────────────────────────────
   THE FILM: the product, Apple-style. One laptop pinned in the
   middle of the screen; as the page scrolls, the real Clavis screens
   play on it one feature at a time (captured from the app's "Clavis
   Test Hotel" demo property, guest names painted out), the device
   turns a little between them, and each gets a caption of a few
   words. The WhatsApp scene brings a phone in front: that chat is
   drawn, because the chatbot isn't in the app yet.

   Every caption restates what the screen itself shows (its own
   headings: "Track stock levels, purchases, and consumption";
   "Periodic filings (GST, TDS, PF, ESI, licences) and per-event FRRO
   Form C records"; length of stay, lead time, most-booked rooms).
   Transforms and opacity only; nothing re-renders on scroll.
   ───────────────────────────────────────────────────────────── */

type Scene = {
  key: string;
  src: string;
  w: number;
  h: number;
  alt: string;
  label: string;
  title: string;
  sub: string;
  /** Where the slow push-in heads, as a transform-origin. */
  origin: string;
  phone?: boolean;
};

const SCENES: Scene[] = [
  {
    key: "dashboard",
    src: "/apps/clavis/screens/dashboard.png",
    w: 2400,
    h: 1500,
    alt: "The Clavis front-desk dashboard: the hotel drawn floor by floor with every room coloured by status, today's arrivals, departures and rooms to clean, and revenue, occupancy and arrivals charts.",
    label: "Front desk",
    title: "The whole day. One glance.",
    sub: "Arrivals, departures, rooms to clean, and how the week is selling.",
    origin: "45% 30%",
  },
  {
    key: "housekeeping",
    src: "/apps/clavis/screens/housekeeping.png",
    w: 2400,
    h: 1500,
    alt: "The Clavis housekeeping board: 24 room cards coloured by status, with a guest's cleaning request flagged at the top.",
    label: "Housekeeping",
    title: "Every room, in colour.",
    sub: "Dirty, cleaning, ready: one board the whole team works from.",
    origin: "55% 45%",
  },
  {
    key: "whatsapp",
    src: "/apps/clavis/screens/housekeeping.png",
    w: 2400,
    h: 1500,
    alt: "The housekeeping board, with a guest's WhatsApp request beside it.",
    label: "WhatsApp",
    title: "Your front desk, on WhatsApp.",
    sub: "Questions answered on the spot. Requests become tickets.",
    origin: "60% 20%",
    phone: true,
  },
  {
    key: "fnb",
    src: "/apps/clavis/screens/fnb-orders.png",
    w: 2400,
    h: 1500,
    alt: "The Clavis F&B orders screen with a room-service order from Room 1002: dosa and veg fried rice, ₹578.",
    label: "F&B",
    title: "Room service, on the folio.",
    sub: "Orders land with the kitchen, room number and total on them.",
    origin: "50% 25%",
  },
  {
    key: "inventory",
    src: "/apps/clavis/screens/inventory.png",
    w: 2400,
    h: 1500,
    alt: "Clavis inventory: linen, bath and electrical stock with levels, value and recent movements.",
    label: "Inventory",
    title: "Every towel, counted.",
    sub: "Stock levels, purchases and consumption, item by item.",
    origin: "40% 40%",
  },
  {
    key: "compliance",
    src: "/apps/clavis/screens/compliance.png",
    w: 2400,
    h: 1500,
    alt: "The Clavis compliance screen: periodic filings with due dates and status, and Form C / FRRO tracked per event.",
    label: "Compliance",
    title: "Filings, on time.",
    sub: "GST, TDS, PF, ESI, licences, and Form C for every foreign guest.",
    origin: "45% 35%",
  },
  {
    key: "statistics",
    src: "/apps/clavis/screens/statistics.png",
    w: 2400,
    h: 1500,
    alt: "Clavis statistics: length of stay, booking lead time, most-booked rooms and room types.",
    label: "Statistics",
    title: "Your week, in numbers.",
    sub: "Length of stay, lead time, the rooms guests book most.",
    origin: "35% 40%",
  },
];

const N = SCENES.length;
const START = 0.07;
const END = 0.97;
const L = (END - START) / N;
const span = (i: number): [number, number] => [START + i * L, START + (i + 1) * L];
const F = 0.018;

function useSceneOpacity(p: MotionValue<number>, i: number) {
  const [a, b] = span(i);
  const inputs = i === 0 ? [0, b - F, b + F] : i === N - 1 ? [a - F, a + F, 1] : [a - F, a + F, b - F, b + F];
  const outputs = i === 0 ? [1, 1, 0] : i === N - 1 ? [0, 1, 1] : [0, 1, 1, 0];
  return useTransform(p, inputs, outputs);
}

function Screen({ p, s, i }: { p: MotionValue<number>; s: Scene; i: number }) {
  const o = useSceneOpacity(p, i);
  const [a, b] = span(i);
  const scale = useTransform(p, [a, b], [1, 1.07]);
  return (
    <motion.div className="fm-shot" style={{ opacity: o }}>
      <motion.div className="absolute inset-0" style={{ scale, transformOrigin: s.origin }}>
        <Image src={s.src} alt={s.alt} fill sizes="(min-width: 1280px) 1080px, 90vw" className="object-cover object-top" priority={i === 0} />
      </motion.div>
    </motion.div>
  );
}

function Title({ p, s, i }: { p: MotionValue<number>; s: Scene; i: number }) {
  const o = useSceneOpacity(p, i);
  const y = useTransform(o, [0, 1], [22, 0]);
  return (
    <motion.div className="fm-caption" style={{ opacity: o, y }}>
      <h2 className="fm-title">{s.title}</h2>
      <p className="fm-sub">{s.sub}</p>
    </motion.div>
  );
}

function Chapter({ p, s, i }: { p: MotionValue<number>; s: Scene; i: number }) {
  const o = useSceneOpacity(p, i);
  const op = useTransform(o, [0, 1], [0.38, 1]);
  const w = useTransform(o, [0, 1], [0.15, 1]);
  return (
    <li className="fm-chapter">
      <motion.span style={{ opacity: op }}>{s.label}</motion.span>
      <motion.i aria-hidden style={{ scaleX: w }} />
    </li>
  );
}

function Phone({ p }: { p: MotionValue<number> }) {
  const i = SCENES.findIndex((s) => s.phone);
  const [a, b] = span(i);
  const o = useTransform(p, [a - 0.004, a + 0.03, b - 0.03, b + 0.004], [0, 1, 1, 0]);
  const x = useTransform(o, [0, 1], [90, 0]);
  const r = useTransform(o, [0, 1], [8, -4]);
  return (
    <motion.div className="fm-phone" style={{ opacity: o, x, rotate: r }} aria-hidden>
      <div className="fm-phone-body">
        <WaHeader />
        <div className="flex flex-1 flex-col gap-2.5 px-3 py-3.5" style={{ background: "#E9E2D8" }}>
          <Bubble side="in" time="07:58">
            Hi! What time is breakfast?
          </Bubble>
          <Bubble side="out" time="07:58">
            Good morning! 7 to 10:30 in the restaurant, ground floor. ☕
          </Bubble>
          <TicketChip done>Answered automatically</TicketChip>
          <Bubble side="in" time="08:02">
            Could we get two extra towels in 304?
          </Bubble>
          <Bubble side="out" time="08:02">
            On its way. Housekeeping has it as ticket #418.
          </Bubble>
          <TicketChip>Ticket #418 · Housekeeping</TicketChip>
        </div>
      </div>
    </motion.div>
  );
}

function StaticFilm() {
  return (
    <Plate id="film" tone="night" className="overflow-hidden">
      <PlateInner>
        <div className="grid grid-cols-1 gap-16 md:grid-cols-2">
          {SCENES.filter((s) => !s.phone).map((s) => (
            <figure key={s.key} className="m-0">
              <div className="overflow-hidden" style={{ borderRadius: 12, background: "#F2F1EE" }}>
                <Image src={s.src} alt={s.alt} width={s.w} height={s.h} sizes="(min-width: 768px) 46vw, 92vw" className="block h-auto w-full" />
              </div>
              <h2 className="fm-title mt-6" style={{ fontSize: "clamp(1.8rem, 3vw, 2.6rem)", textAlign: "left" }}>
                {s.title}
              </h2>
              <p className="fm-sub" style={{ textAlign: "left", marginLeft: 0 }}>
                {s.sub}
              </p>
            </figure>
          ))}
        </div>
      </PlateInner>
    </Plate>
  );
}

export function ClavisFilm() {
  const reduced = useReducedMotionSafe();
  const track = useRef<HTMLDivElement>(null);
  const { scrollYProgress: p } = useScroll({ target: track, offset: ["start start", "end end"] });

  // The laptop rises and flattens as the film starts, turns a little at each
  // cut, and settles back at the end.
  const cuts: number[] = [];
  const turns: number[] = [];
  cuts.push(START);
  turns.push(0);
  for (let i = 0; i < N; i++) {
    const [a, b] = span(i);
    cuts.push((a + b) / 2);
    turns.push(0);
    if (i < N - 1) {
      cuts.push(b);
      turns.push(i % 2 ? 5 : -5);
    }
  }
  const rotateY = useTransform(p, cuts, turns);
  const rotateX = useTransform(p, [0, START, END, 1], [26, 0, 0, 8]);
  const scale = useTransform(p, [0, START, END, 1], [0.84, 1, 1, 0.94]);
  const y = useTransform(p, [0, START], [70, 0]);

  if (reduced) return <StaticFilm />;

  return (
    <Plate id="film" tone="night" bare pinned>
      <div ref={track} className="fm-track" style={{ height: `${N * 78 + 70}vh` }}>
        <div className="fm-stage">
          <div className="fm-captions">
            {SCENES.map((s, i) => (
              <Title key={s.key} p={p} s={s} i={i} />
            ))}
          </div>

          <div className="fm-rig">
            <motion.div className="fm-device" style={{ rotateX, rotateY, scale, y }}>
              <div className="fm-screen">
                <div className="fm-screen-inner">
                  {SCENES.map((s, i) => (
                    <Screen key={s.key} p={p} s={s} i={i} />
                  ))}
                </div>
              </div>
              <div aria-hidden className="fm-base" />
            </motion.div>
            <Phone p={p} />
          </div>

          <ol className="fm-chapters m-0 list-none p-0" aria-hidden>
            {SCENES.map((s, i) => (
              <Chapter key={s.key} p={p} s={s} i={i} />
            ))}
          </ol>
          <div className="fm-note">
            <Caption kind="app">Clavis Test Hotel · the chat on the phone is illustrative</Caption>
          </div>
        </div>
      </div>
    </Plate>
  );
}
