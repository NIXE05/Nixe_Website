"use client";

import { AnimatePresence, LayoutGroup, motion, type PanInfo } from "framer-motion";
import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from "react";

import { Plate, PlateInner, SectionHead } from "@/components/Plate";

import { AMBER } from "./brand";
import { Horizon, HZ_PAD } from "./Horizon";
import { Bubble, Caption, FORM_FIELDS, JAKARTA, SHOT_LIGHT, SpecimenPassport, Spreadsheet, TicketChip, WaHeader } from "./parts";

/* ─────────────────────────────────────────────────────────────
   TRY IT YOURSELF: four small demos that run in the page, so a
   visitor uses Clavis instead of reading about it. All four are
   illustrative and self-contained (no network, no data leaves the
   page): an ID scan that fills the check-in form and Form C's
   passport details, a WhatsApp chat whose requests become tickets,
   an in-room QR menu whose orders land with F&B and on the folio,
   and a slider between a spreadsheet and the real dashboard. The
   chatbot and guest-side QR ordering are not in the app yet
   (content.ts), so their demos say "Illustrative demo"; the
   dashboard in the slider is the app's.
   ───────────────────────────────────────────────────────────── */

const EASE = [0.22, 1, 0.36, 1] as const;

const TABS = [
  { key: "scan", label: "Scan an ID" },
  { key: "chat", label: "Text the hotel" },
  { key: "order", label: "Order from the room" },
  { key: "excel", label: "Spreadsheet vs Clavis" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

function useTimers() {
  const ids = useRef<number[]>([]);
  useEffect(() => () => ids.current.forEach((t) => window.clearTimeout(t)), []);
  return (fn: () => void, ms: number) => {
    ids.current.push(window.setTimeout(fn, ms));
  };
}

/** Each demo fades in on its own. No exit animation: the scan demo's shared
 *  layout (the passport moving into the reader) would hold an exit open. */
function Panel({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }} className="try-panel">
      {children}
    </motion.div>
  );
}

/* ── 1 · Scan an ID ─────────────────────────────────────────── */

function ScanDemo() {
  const [state, setState] = useState<"idle" | "scanning" | "done">("idle");
  const reader = useRef<HTMLDivElement>(null);
  const later = useTimers();

  const scan = () => {
    if (state !== "idle") return;
    setState("scanning");
    later(() => setState("done"), 1650);
  };
  const onDragEnd = (_: unknown, info: PanInfo) => {
    const r = reader.current?.getBoundingClientRect();
    if (!r) return;
    const { x, y } = info.point;
    const sx = x - window.scrollX;
    const sy = y - window.scrollY;
    if (sx > r.left - 40 && sx < r.right + 40 && sy > r.top - 40 && sy < r.bottom + 40) scan();
  };

  const inReader = state !== "idle";
  return (
    <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
      <div>
        <div className="try-tray">
          {!inReader && (
            <motion.div
              layoutId="specimen"
              className="try-passport"
              drag
              dragSnapToOrigin
              dragElastic={0.6}
              onDragEnd={onDragEnd}
              whileDrag={{ scale: 1.04, rotate: -2 }}
              style={{ touchAction: "none" }}
            >
              <SpecimenPassport />
            </motion.div>
          )}
          {inReader && <div className="try-passport-ghost">Passport placed</div>}
        </div>
        <div ref={reader} className={`try-reader ${inReader ? "is-busy" : ""}`}>
          <span className="try-reader-label">ID reader · on the front desk&apos;s computer</span>
          {inReader ? (
            <motion.div layoutId="specimen" className="try-passport is-placed">
              <SpecimenPassport beam={<span aria-hidden className={`cl-beam ${state === "scanning" ? "is-on" : ""}`} />} />
            </motion.div>
          ) : (
            <span className="try-reader-hint">Drag the passport here</span>
          )}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" className="try-btn is-solid" onClick={scan} disabled={state !== "idle"}>
            {state === "idle" ? "Scan the passport" : state === "scanning" ? "Reading…" : "Read"}
          </button>
          {state === "done" && (
            <button type="button" className="try-btn" onClick={() => setState("idle")}>
              Scan again
            </button>
          )}
          <Caption kind="drawn">ICAO&apos;s specimen passport</Caption>
        </div>
      </div>

      <div className="try-form" aria-live="polite">
        <div className="mb-4 flex items-center justify-between">
          <span className="mono-label" style={{ fontSize: "0.56rem", color: "rgba(15,23,42,0.55)" }}>
            Check-in · Room 304
          </span>
          <span className="mono-label flex items-center gap-1.5" style={{ fontSize: "0.5rem", color: state === "done" ? "#92400E" : "rgba(15,23,42,0.35)" }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: state === "done" ? AMBER : "rgba(15,23,42,0.2)" }} />
            {state === "done" ? "Read from ID" : "Waiting for an ID"}
          </span>
        </div>
        {FORM_FIELDS.map(([k, v], i) => (
          <div key={k} className="flex items-baseline justify-between gap-4 py-2.5" style={{ borderTop: "1px solid #EEF0F3" }}>
            <span style={{ fontSize: "0.76rem", color: "rgba(15,23,42,0.5)" }}>{k}</span>
            <AnimatePresence mode="wait">
              {state === "done" ? (
                <motion.span
                  key="v"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: 0.12 * i, ease: EASE }}
                  style={{ fontSize: "0.9rem", fontWeight: 600, color: "#0F172A" }}
                >
                  {v}
                </motion.span>
              ) : (
                <motion.span key="e" className="try-empty" exit={{ opacity: 0 }} />
              )}
            </AnimatePresence>
          </div>
        ))}
        <motion.div
          className="mt-4 flex items-center justify-between gap-3 px-3 py-2.5"
          animate={{ opacity: state === "done" ? 1 : 0.45 }}
          transition={{ delay: state === "done" ? 0.75 : 0 }}
          style={{
            borderRadius: 10,
            background: state === "done" ? "#FFF7E6" : "#F4F5F7",
            border: `1px solid ${state === "done" ? "rgba(245,158,11,0.45)" : "#E6E8EC"}`,
          }}
        >
          <span style={{ fontSize: "0.8rem", fontWeight: 700, color: state === "done" ? "#92400E" : "rgba(15,23,42,0.45)" }}>
            {state === "done" ? "Form C · passport details from the scan" : "Form C · waiting"}
          </span>
          {state === "done" && (
            <span className="flex size-5 items-center justify-center" style={{ borderRadius: 999, background: AMBER, color: "#FFFFFF", fontSize: "0.7rem", fontWeight: 800 }}>
              ✓
            </span>
          )}
        </motion.div>
      </div>
    </div>
  );
}

/* ── 2 · Text the hotel ─────────────────────────────────────── */

/* The concierge as the app is building it (packages/shared/src/whatsapp-bot.ts
   in the Clavis repo): buttons and keywords, no AI. A housekeeping or repair
   word gets the hotel's own list, and the pick goes on that team's board; a
   food word gets the room-service menu; "hi" gets three buttons; a thank-you
   gets no reply; anything else goes to the front desk, where a person reads
   it. Every line the assistant says here is the app's own. The guest is the
   one the scan demo checked in to 304, so their messages are the green ones. */

type Choice = { id: string; title: string };
type Msg = { id: number; side: "in" | "out"; text: string; time: string; choices?: Choice[]; link?: string; chip?: string };
type Team = "Housekeeping" | "Maintenance" | "Front desk";
type Ticket = { id: number; team: Team; room: string; what: string; step: number };

/** Where a request is, in each board's own words. The desk's row waits for a person. */
const STEPS: Record<Team, string[]> = {
  Housekeeping: ["Pending", "Accepted", "Completed"],
  Maintenance: ["Open", "In progress", "Resolved"],
  "Front desk": ["Waiting"],
};
const TONES = ["open", "assigned", "done"];

const ROOM = "304";
const WELCOME: Choice[] = [
  { id: "food", title: "Order food" },
  { id: "hk", title: "Housekeeping" },
  { id: "help", title: "Help" },
];
/** The hotel's own request types (the app's defaults), and the last row, which reaches a person. */
const LISTS = {
  hk: { body: `What do you need in room ${ROOM}?`, rows: ["Extra towels", "Extra pillow", "Toiletries", "Room cleaning", "Laundry pickup"], last: { id: "other", title: "Something else" } },
  help: { body: `What's wrong in room ${ROOM}?`, rows: ["AC not working", "Plumbing issue", "Lights not working", "Slow internet"], last: { id: "person", title: "Talk to the front desk" } },
};

const SUGGEST = ["Two extra towels, please", "The AC isn't cooling", "Breakfast in the room?", "Can I check out late?"];

/** A message as words: lower-case, apostrophes dropped ("isn't" reads "isnt"), "hiiii" folded to "hii". */
const wordsOf = (s: string) => (s.toLowerCase().replace(/['’]/g, "").match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).map((w) => w.replace(/(\p{L})\1{2,}/gu, "$1$1"));

type Action = "food" | "hk" | "help" | "person";
type Key = { words: string[]; stem: boolean[]; loose?: boolean };
/** Four letters or more is a stem ("towel" finds "towels"); shorter, or marked "=", is the whole word ("ac" never finds "account"). */
const keys = (list: string, loose = false): Key[] =>
  list.split(", ").map((raw) => {
    const whole = raw.startsWith("=");
    const words = wordsOf(whole ? raw.slice(1) : raw);
    return { words, stem: words.map((w) => !whole && w.length >= 4), loose };
  });
const word = (w: string, key: string, stem: boolean, loose?: boolean) => (stem ? w.startsWith(key) : w === key) || (!!loose && w.length >= 4 && key.startsWith(w));
const at = (ws: string[], i: number, k: Key) => i + k.words.length <= ws.length && k.words.every((key, j) => word(ws[i + j], key, k.stem[j], k.loose));
const first = (ws: string[], k: Key) => ws.findIndex((_, i) => at(ws, i, k));

/* The concierge's word lists, in English (the app also reads Hindi and Tamil),
   then the words of the hotel's own request types (the app's defaults), which
   also count when a guest writes only their start ("toilet" for "Toiletries").
   At the same word, the lists win over the request types. */
const ACTIONS: [Action, Key[]][] = [
  ["food", keys("food, hungr, starv, eat, eating, menu, breakfast, lunch, dinner, supper, snack, meal, tea, coffee, chai, juice, sandwich, room service, roomservice, dining, restaurant, biryani, dosa, idli, thali, paratha, parotta, roti, pizza, burger, noodle, soup, omelet")],
  ["hk", keys("towel, pillow, clean, blanket, toiletr, laundr, soap, shampoo, conditioner, tooth, =comb, razor, shav, dental, sheet, bedsheet, linen, duvet, quilt, mattress, housekeep, hk, dirty, dust, trash, garbage, bin, smell, stink, mop, sweep, vacuum, tissue, toilet paper, toilet roll, hanger, slipper, =robe, =robes, bathrobe, iron, amenit, make up, shower cap, shower gel")],
  ["help", keys("=help, repair, fix, fixing, broke, damage, leak, drip, flood, blocked, blockage, clog, choke, drain, flush, tap, taps, geyser, heater, shower, plumb, pipe, ac, a c, aircon, air condition, not cool, fan, fans, light, bulb, lamp, power, electric, no current, socket, plug, switch, tv, television, remote, wifi, wi fi, internet, network, signal, door, window, lock, hot water, no water, not work, stopped work, doesnt work, dont work, isnt work, wont work, not turn, not switch")],
  ["person", keys("person, human, staff, reception, frontdesk, front desk, front office, desk, manager, talk, speak, call me, call back, callback, agent, operator, complain, urgent, emergency, doctor, medic, ambulance, police, checkout, check out, bill, billing, invoice, payment, pay, refund, taxi, cab, airport, transport, wake up, wakeup, extend, extra bed, key, keys, keycard, locked out, =park, parking, luggage, baggage, lost")],
  ["hk", keys("towels, pillow, toiletries, cleaning, laundry", true)],
  ["help", keys("plumbing, lights, internet", true)],
  ["food", keys("coffee, bottled, water, dining", true)],
  ["person", keys("wake, checkout", true)],
];
const GREETINGS = keys("hi, hii, hiya, hey, heyy, hello, helo, hallo, hlo, greetings, good morning, good afternoon, good evening, gud morning, morning, evening, namaste, namaskar, vanakkam, salaam, salam");
const ACKS = keys("ok, okk, okay, okie, oky, k, kk, thank, thanx, thnx, thnks, thx, tq, ty, tnx, tks, cool, great, nice, perfect, awesome, fine, alright, allright, noted, welcome, done, good, bye, byee, goodbye, good night, gn, tc, take care, got it, sounds good, no problem, np, helpful, appreciate");
const FILLER = keys("you, u, so, much, very, a, lot, sir, madam, maam, mam, dear, team, all, again, for, the, it, that, is, was, its, and, too, also, there, everyone");

/** What a typed message asks for, read the way the concierge reads it. Null is "it can't tell". */
function intentOf(text: string): Action | "greeting" | "ack" | null {
  const ws = wordsOf(text);
  if (ws.length === 0) return "ack"; // 👍, "!!"
  // The earliest thing to do wins; at the same word, the longer phrase, then the earlier list.
  let best: { i: number; n: number; want: Action } | null = null;
  for (const [want, list] of ACTIONS) {
    for (const k of list) {
      const i = first(ws, k);
      if (i >= 0 && (!best || i < best.i || (i === best.i && k.words.length > best.n))) best = { i, n: k.words.length, want };
    }
  }
  if (best) return best.want;
  if (GREETINGS.some((k) => first(ws, k) >= 0)) return "greeting";
  // A thank-you only when every word is a thanks, an ok or filler: "thanks, is the pool open" is a question.
  let thanked = false;
  for (let i = 0; i < ws.length; ) {
    const n = Math.max(0, ...ACKS.filter((k) => at(ws, i, k)).map((k) => k.words.length));
    if (n > 0) {
      thanked = true;
      i += n;
    } else if (FILLER.some((k) => at(ws, i, k))) i++;
    else return null;
  }
  return thanked ? "ack" : null;
}

const clock = (m: number) => `${String(8 + Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** The assistant's buttons, as WhatsApp draws them under its message. */
const WA_BUTTON = { padding: "6px 12px", borderRadius: 999, background: "#FFFFFF", color: "#075E54", fontSize: "0.76rem", fontWeight: 600, boxShadow: "0 1px 1px rgba(10,10,10,0.08)" } as const;

function ChatDemo() {
  const [msgs, setMsgs] = useState<Msg[]>([
    { id: 0, side: "out", text: "Hi", time: "08:00" },
    { id: 1, side: "in", text: `Hi Anna — room ${ROOM}. What can we do for you?`, time: "08:00", choices: WELCOME },
  ]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const minute = useRef(1);
  const nextId = useRef(2);
  const ticketNo = useRef(1);
  const open = useRef(new Set<string>());
  const desk = useRef<number | null>(null);
  const later = useTimers();
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [msgs, typing]);

  /** The assistant answers after a moment; `then` runs as the answer lands. */
  const say = (m: Pick<Msg, "text" | "choices" | "link" | "chip">, time: string, then?: () => void) => {
    setTyping(true);
    later(() => {
      setTyping(false);
      setMsgs((ms) => [...ms, { id: nextId.current++, side: "in", time, ...m }]);
      then?.();
    }, 900);
  };
  const move = (id: number, step: number) => setTickets((t) => t.map((x) => (x.id === id ? { ...x, step } : x)));

  /** A pick from a list goes on that team's board, once while it is still open. */
  const raise = (label: string, time: string) => {
    if (open.current.has(label)) return say({ text: "We've already asked — someone is on the way." }, time);
    const team: Team = LISTS.hk.rows.includes(label) ? "Housekeeping" : "Maintenance";
    const id = ticketNo.current++;
    open.current.add(label);
    const text =
      team === "Housekeeping"
        ? `We've asked housekeeping for ${label.charAt(0).toLowerCase() + label.slice(1)} in room ${ROOM}.`
        : `We've told maintenance about "${label}" in room ${ROOM} — someone will come and look.`;
    say({ text, chip: `${team} · on the board` }, time, () => {
      setTickets((t) => [{ id, team, room: ROOM, what: label, step: 0 }, ...t].slice(0, 4));
      later(() => move(id, 1), 1800);
      later(() => {
        move(id, 2);
        open.current.delete(label);
      }, 4600);
    });
  };

  /** What it can't sort, a person reads. It says so once; after that the desk's row just takes the newest words. */
  const toDesk = (words: string, time: string) => {
    const what = `“${words.length > 38 ? `${words.slice(0, 37)}…` : words}”`;
    const waiting = desk.current;
    if (waiting !== null) return setTickets((t) => t.map((x) => (x.id === waiting ? { ...x, what } : x)));
    const id = ticketNo.current++;
    desk.current = id;
    const row: Ticket = { id, team: "Front desk", room: ROOM, what, step: 0 };
    say({ text: "I've passed this to the front desk — they'll reply here shortly.", choices: WELCOME, chip: "Front desk · a person replies" }, time, () =>
      setTickets((t) => [row, ...t].slice(0, 4)),
    );
  };

  /** A typed message, or a tap on one of the assistant's buttons (sent as its title, the way WhatsApp shows a tap). */
  const send = (text: string, tap?: string) => {
    const body = text.trim();
    if (!body || typing) return;
    const time = clock(minute.current++);
    setMsgs((m) => [...m, { id: nextId.current++, side: "out", text: body, time }]);
    setDraft("");
    const want = tap ?? intentOf(body);
    if (want === "ack") return; // a thank-you gets no reply at all
    if (want === "greeting") return say({ text: `Hi Anna — room ${ROOM}. What can we do for you?`, choices: WELCOME }, time);
    if (want === "food") return say({ text: `Here's the room service menu for room ${ROOM}. Your order goes on the room bill.`, link: "Open menu" }, time);
    if (want === "hk" || want === "help") {
      const l = LISTS[want];
      return say({ text: l.body, choices: [...l.rows.map((r) => ({ id: `req:${r}`, title: r })), l.last] }, time);
    }
    if (want?.startsWith("req:")) return raise(want.slice(4), time);
    toDesk(body, time);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send(draft);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
      <div className="try-phone">
        <WaHeader />
        <div ref={list} className="try-chat" aria-live="polite">
          {msgs.map((m, i) => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }} className="flex flex-col gap-2">
              <Bubble side={m.side} time={m.time}>
                {m.text}
                {m.link && (
                  <span className="mt-2 block pt-1.5 text-center" style={{ borderTop: "1px solid rgba(15,23,42,0.1)", color: "#075E54", fontWeight: 600 }}>
                    ↗ {m.link}
                  </span>
                )}
              </Bubble>
              {/* Only the newest message's buttons, so an old list can't be picked twice by accident. */}
              {m.choices && i === msgs.length - 1 && !typing && (
                <div className="flex flex-wrap gap-1.5" style={{ maxWidth: "84%" }}>
                  {m.choices.map((c) => (
                    <button key={c.id} type="button" onClick={() => send(c.title, c.id)} style={WA_BUTTON}>
                      {c.title}
                    </button>
                  ))}
                </div>
              )}
              {m.chip && <TicketChip>{m.chip}</TicketChip>}
            </motion.div>
          ))}
          {typing && (
            <div className="try-typing" aria-label="Clavis is typing">
              <i />
              <i />
              <i />
            </div>
          )}
        </div>
        <div className="try-suggest">
          {SUGGEST.map((s) => (
            <button key={s} type="button" onClick={() => send(s)} disabled={typing}>
              {s}
            </button>
          ))}
        </div>
        <form className="try-input" onSubmit={onSubmit}>
          <label className="sr-only" htmlFor="try-msg">
            Message the hotel
          </label>
          <input id="try-msg" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Message" autoComplete="off" maxLength={120} />
          <button type="submit" aria-label="Send" disabled={!draft.trim() || typing}>
            ➤
          </button>
        </form>
      </div>

      <div>
        <div className="try-board">
          <div className="try-board-head">
            <span>Requests</span>
            <span className="mono-label" style={{ fontSize: "0.5rem", color: "rgba(15,23,42,0.45)" }}>
              Routed by type
            </span>
          </div>
          {tickets.length === 0 && <p className="try-board-empty">Ask for towels or a repair and it lands here, with the right team. Food gets the menu. Anything else goes to a person at the front desk.</p>}
          <AnimatePresence initial={false}>
            {tickets.map((t) => (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, x: -30, scale: 0.97 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="try-ticket"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="mono-label" style={{ fontSize: "0.52rem", color: "#92400E" }}>
                    {t.team}
                  </span>
                  <span className={`try-status is-${TONES[t.step]}`}>{STEPS[t.team][t.step]}</span>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between gap-3">
                  <span style={{ fontSize: "0.92rem", fontWeight: 600, color: "#0F172A" }}>{t.what}</span>
                  <span style={{ fontSize: "0.78rem", color: "rgba(15,23,42,0.55)" }}>Room {t.room}</span>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <div className="mt-4">
          <Caption kind="drawn">demo · the WhatsApp chatbot isn&apos;t in the app yet</Caption>
        </div>
      </div>
    </div>
  );
}

/* ── 3 · Order from the room ────────────────────────────────── */

const MENU = [
  { key: "dosa", name: "Masala dosa", price: 180 },
  { key: "rice", name: "Veg fried rice", price: 220 },
  { key: "coffee", name: "Filter coffee", price: 60 },
  { key: "lime", name: "Fresh lime soda", price: 90 },
];
const HK = [
  { key: "towels", name: "Extra towels" },
  { key: "clean", name: "Clean my room" },
  { key: "laundry", name: "Laundry pickup" },
];

type Row = { id: string; kind: "food" | "hk"; items: string; total: number; status: string };

function OrderDemo() {
  const [tab, setTab] = useState<"food" | "hk">("food");
  const [qty, setQty] = useState<Record<string, number>>({ dosa: 1, rice: 1 });
  const [rows, setRows] = useState<Row[]>([]);
  const [folio, setFolio] = useState(3700);
  const seq = useRef(3);
  const later = useTimers();

  const total = MENU.reduce((s, m) => s + (qty[m.key] ?? 0) * m.price, 0);
  const bump = (k: string, d: number) => setQty((q) => ({ ...q, [k]: Math.max(0, Math.min(9, (q[k] ?? 0) + d)) }));

  const progress = (id: string, steps: string[]) => {
    steps.forEach((s, i) => later(() => setRows((r) => r.map((x) => (x.id === id ? { ...x, status: s } : x))), 1500 * (i + 1)));
  };

  const placeFood = () => {
    if (!total) return;
    const id = `ORD-1019-${String(seq.current++).padStart(4, "0")}`;
    const items = MENU.filter((m) => qty[m.key]).map((m) => `${m.name} ×${qty[m.key]}`).join(", ");
    setRows((r) => [{ id, kind: "food" as const, items, total, status: "Open" }, ...r].slice(0, 4));
    setFolio((f) => f + total);
    setQty({});
    progress(id, ["In progress", "Served"]);
  };
  const askHk = (name: string) => {
    const id = `REQ-${String(418 + seq.current++)}`;
    setRows((r) => [{ id, kind: "hk" as const, items: name, total: 0, status: "Open" }, ...r].slice(0, 4));
    progress(id, ["Assigned", "Done"]);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
      <div className="try-phone is-light">
        <div className="px-4 pb-3 pt-4" style={{ borderBottom: "1px solid #EEE" }}>
          <div className="mono-label" style={{ color: "rgba(10,10,10,0.45)", fontSize: "0.5rem" }}>
            Room 304 · scanned from the QR card
          </div>
          <div style={{ fontFamily: JAKARTA, fontWeight: 800, fontSize: "1.05rem", color: "#0A0A0A" }}>What can we get you?</div>
          <div className="mt-3 flex gap-1.5" role="tablist" aria-label="In-room menu">
            {(["food", "hk"] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className="px-3 py-1"
                style={{ fontSize: "0.7rem", borderRadius: 999, background: tab === k ? "#0F172A" : "#F1F1F1", color: tab === k ? "#FFFFFF" : "rgba(10,10,10,0.6)" }}
              >
                {k === "food" ? "Food" : "Housekeeping"}
              </button>
            ))}
          </div>
        </div>
        {tab === "food" ? (
          <div className="px-4 py-1">
            {MENU.map((m) => (
              <div key={m.key} className="flex items-center justify-between py-2.5" style={{ borderBottom: "1px solid #F3F3F3" }}>
                <div>
                  <div style={{ fontSize: "0.84rem", color: "#0A0A0A", fontWeight: 600 }}>{m.name}</div>
                  <div style={{ fontSize: "0.72rem", color: "rgba(10,10,10,0.5)" }}>₹{m.price}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" className="try-step" onClick={() => bump(m.key, -1)} aria-label={`One less ${m.name}`}>
                    −
                  </button>
                  <span style={{ minWidth: 14, textAlign: "center", fontSize: "0.85rem", fontWeight: 700 }}>{qty[m.key] ?? 0}</span>
                  <button type="button" className="try-step is-add" onClick={() => bump(m.key, 1)} aria-label={`One more ${m.name}`}>
                    +
                  </button>
                </div>
              </div>
            ))}
            <button type="button" className="try-place" onClick={placeFood} disabled={!total}>
              {total ? `Place order · ₹${total}` : "Add something"}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 px-4 py-4">
            {HK.map((h) => (
              <button key={h.key} type="button" className="try-hk" onClick={() => askHk(h.name)}>
                {h.name}
                <span aria-hidden>→</span>
              </button>
            ))}
            <p style={{ fontSize: "0.72rem", color: "rgba(10,10,10,0.5)", marginTop: 6 }}>No charge. Housekeeping gets a ticket with your room on it.</p>
          </div>
        )}
      </div>

      <div>
        <div className="try-board">
          <div className="try-board-head">
            <span>F&amp;B orders &amp; requests</span>
            <span className="mono-label" style={{ fontSize: "0.5rem", color: "rgba(15,23,42,0.45)" }}>
              Room 304 folio · ₹{folio.toLocaleString("en-IN")}
            </span>
          </div>
          {rows.length === 0 && <p className="try-board-empty">Place an order or ask housekeeping: it lands here with the room number on it, and food goes on the folio.</p>}
          <AnimatePresence initial={false}>
            {rows.map((r) => (
              <motion.div
                key={r.id}
                layout
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="try-ticket"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="mono-label" style={{ fontSize: "0.52rem", color: "#92400E" }}>
                    {r.id} · {r.kind === "food" ? "Kitchen" : "Housekeeping"} · Room 304
                  </span>
                  <span className={`try-status is-${r.status === "Served" || r.status === "Done" ? "done" : r.status === "Open" ? "open" : "assigned"}`}>{r.status}</span>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between gap-3">
                  <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "#0F172A" }}>{r.items}</span>
                  <span style={{ fontSize: "0.82rem", color: "rgba(15,23,42,0.6)", whiteSpace: "nowrap" }}>{r.total ? `₹${r.total}` : "Ticket"}</span>
                </div>
                <div className="mt-1" style={{ fontSize: "0.72rem", color: "rgba(15,23,42,0.45)" }}>
                  ☎ Follow up by phone · ext. 304
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <div className="mt-4">
          <Caption kind="drawn">demo · guest-side QR ordering isn&apos;t in the app yet</Caption>
        </div>
      </div>
    </div>
  );
}

/* ── 4 · Spreadsheet vs Clavis ──────────────────────────────── */

function ExcelSlider() {
  const [x, setX] = useState(52);
  const frame = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const fromPointer = (clientX: number) => {
    const r = frame.current?.getBoundingClientRect();
    if (!r) return;
    setX(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  };
  const down = (e: RPointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    fromPointer(e.clientX);
  };
  useEffect(() => {
    const move = (e: PointerEvent) => dragging.current && fromPointer(e.clientX);
    const up = () => (dragging.current = false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, []);
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") setX((v) => Math.max(0, v - 5));
    if (e.key === "ArrowRight") setX((v) => Math.min(100, v + 5));
  };

  return (
    <div>
      <div ref={frame} className="try-compare" onPointerDown={down} style={{ boxShadow: SHOT_LIGHT, touchAction: "pan-y" }}>
        <div aria-hidden className="absolute inset-0">
          <Spreadsheet />
        </div>
        <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${x}%)` }}>
          <Image
            src="/apps/clavis/screens/dashboard.png"
            alt="The Clavis front-desk dashboard, next to the same day kept in a spreadsheet."
            fill
            sizes="(min-width: 1280px) 1180px, 94vw"
            className="object-cover object-top"
          />
        </div>
        <span className="try-compare-tag is-left">Spreadsheet</span>
        <span className="try-compare-tag is-right">Clavis</span>
        <div
          className="try-handle"
          style={{ left: `${x}%` }}
          role="slider"
          tabIndex={0}
          aria-label="Compare the spreadsheet with Clavis"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(x)}
          onKeyDown={key}
        >
          <span aria-hidden>‹ ›</span>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <Caption kind="app">Front desk dashboard · Clavis Test Hotel</Caption>
        <span className="mono-label" style={{ color: "var(--tone-fg-4)", fontSize: "0.56rem" }}>
          Drag the line
        </span>
      </div>
    </div>
  );
}

/* ── The plate ──────────────────────────────────────────────── */

export function ClavisTry() {
  const [tab, setTab] = useState<TabKey>("scan");
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.key === tab);
    if (e.key === "ArrowRight") setTab(TABS[(i + 1) % TABS.length].key);
    if (e.key === "ArrowLeft") setTab(TABS[(i - 1 + TABS.length) % TABS.length].key);
  };
  return (
    <Plate id="try" tone="paper" index="01" style={{ paddingTop: HZ_PAD }}>
      {/* Dawn after the corridor's night. */}
      <Horizon edge="top" light="dawn" />
      <PlateInner>
        <SectionHead index="01" label="Try it yourself" headline={["Try it.", "Right here."]} kicker="Four small demos. No sign-up, nothing sent anywhere." className="mb-12 md:mb-16" />

        <div role="tablist" aria-label="Demos" className="try-tabs" onKeyDown={onTabKey}>
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`try-tab-${t.key}`}
              aria-selected={tab === t.key}
              aria-controls="try-stage"
              tabIndex={tab === t.key ? 0 : -1}
              onClick={() => setTab(t.key)}
              className={tab === t.key ? "is-on" : ""}
            >
              {t.label}
              {tab === t.key && <motion.span layoutId="try-tab-bar" className="try-tab-bar" />}
            </button>
          ))}
        </div>

        <div id="try-stage" role="tabpanel" aria-labelledby={`try-tab-${tab}`} className="try-stage">
          <Panel key={tab}>
            {tab === "scan" && (
              <LayoutGroup id="scan">
                <ScanDemo />
              </LayoutGroup>
            )}
            {tab === "chat" && <ChatDemo />}
            {tab === "order" && <OrderDemo />}
            {tab === "excel" && <ExcelSlider />}
          </Panel>
        </div>
      </PlateInner>
    </Plate>
  );
}

