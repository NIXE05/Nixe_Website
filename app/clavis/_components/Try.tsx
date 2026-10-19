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
   page): an ID scan that fills the check-in form and Form C, a
   WhatsApp chat whose requests become tickets, an in-room QR menu
   whose orders land with F&B and on the folio, and a slider between
   a spreadsheet and the real dashboard. The chatbot and guest-side
   QR ordering are not in the app yet (content.ts), so their demos
   say "Illustrative demo"; the dashboard in the slider is the app's.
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
            {state === "done" ? "Form C · filled from the same scan" : "Form C · waiting"}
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

type Msg = { id: number; side: "in" | "out"; text: string; time: string; chip?: { text: string; done?: boolean } };
type Ticket = { id: number; team: "Housekeeping" | "Maintenance" | "Front office"; room: string; what: string; status: "Open" | "Assigned" | "Done" };

const SUGGEST = ["What time is breakfast?", "Two extra towels in 304", "The AC isn't cooling", "Can I check out late?", "What's the Wi-Fi?"];

function reply(text: string): { answer: string; ticket?: Omit<Ticket, "id" | "status" | "room">; auto?: boolean } {
  const t = text.toLowerCase();
  if (/breakfast/.test(t)) return { answer: "Breakfast is 7 to 10:30 in the restaurant, ground floor. ☕", auto: true };
  if (/wi-?fi|password|internet/.test(t)) return { answer: "Network: GrandMarina-Guest. The password is on the card by your bed.", auto: true };
  if (/check.?out|late/.test(t)) return { answer: "Check-out is at 11. I've asked the front desk about a late check-out; they'll confirm here.", ticket: { team: "Front office", what: "Late check-out request" } };
  if (/towel|pillow|blanket|soap|toiletr|water|shampoo/.test(t)) return { answer: "On its way. Housekeeping has it.", ticket: { team: "Housekeeping", what: text.length < 40 ? text : "Guest request" } };
  if (/clean|tidy|make up/.test(t)) return { answer: "I've asked housekeeping to make up the room.", ticket: { team: "Housekeeping", what: "Room cleaning" } };
  if (/\bac\b|a\/c|cold|hot|cool|light|tv|leak|broken|not working|fan|geyser/.test(t)) return { answer: "Sorry about that. Maintenance is on it.", ticket: { team: "Maintenance", what: text.length < 40 ? text : "Fix in the room" } };
  if (/food|menu|dinner|lunch|hungry|order|tea|coffee/.test(t)) return { answer: "Scan the QR card on your desk for the menu, or tell me what you'd like and I'll send it to the kitchen.", auto: true };
  return { answer: "Thanks! I've passed this to the front desk; someone will reply here shortly.", ticket: { team: "Front office", what: text.length < 40 ? text : "Guest message" } };
}

const clock = (m: number) => `${String(8 + Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

function ChatDemo() {
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 0, side: "out", text: "Welcome to Grand Marina! Ask me anything, or tell me what you need.", time: "08:00" }]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const minute = useRef(1);
  const nextId = useRef(1);
  const ticketNo = useRef(418);
  const later = useTimers();
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [msgs, typing]);

  const send = (text: string) => {
    const body = text.trim();
    if (!body || typing) return;
    const time = clock(minute.current++);
    setMsgs((m) => [...m, { id: nextId.current++, side: "in", text: body, time }]);
    setDraft("");
    setTyping(true);
    const r = reply(body);
    const room = (/\b([1-9]\d{2,3})\b/.exec(body) ?? [])[1] ?? "304";
    later(() => {
      setTyping(false);
      const tno = r.ticket ? ticketNo.current++ : 0;
      setMsgs((m) => [
        ...m,
        {
          id: nextId.current++,
          side: "out",
          text: r.ticket ? `${r.answer} Ticket #${tno}.` : r.answer,
          time,
          chip: r.auto ? { text: "Answered automatically", done: true } : r.ticket ? { text: `Ticket #${tno} · ${r.ticket.team}` } : undefined,
        },
      ]);
      if (r.ticket) {
        const tk: Ticket = { id: tno, team: r.ticket.team, room, what: r.ticket.what, status: "Open" };
        setTickets((t) => [tk, ...t].slice(0, 4));
        later(() => setTickets((t) => t.map((x) => (x.id === tno ? { ...x, status: "Assigned" } : x))), 1800);
        later(() => {
          setTickets((t) => t.map((x) => (x.id === tno ? { ...x, status: "Done" } : x)));
          setMsgs((m) => [...m, { id: nextId.current++, side: "out", text: `Done ✓ ${r.ticket!.team} has closed ticket #${tno}.`, time: clock(minute.current++), chip: { text: `#${tno} closed`, done: true } }]);
        }, 4600);
      }
    }, 900);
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
          {msgs.map((m) => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }} className="flex flex-col gap-2">
              <Bubble side={m.side} time={m.time}>
                {m.text}
              </Bubble>
              {m.chip && <TicketChip done={m.chip.done}>{m.chip.text}</TicketChip>}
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
            <span>Tickets</span>
            <span className="mono-label" style={{ fontSize: "0.5rem", color: "rgba(15,23,42,0.45)" }}>
              Routed by type
            </span>
          </div>
          {tickets.length === 0 && <p className="try-board-empty">Ask for something: towels, a fix, a late check-out. It lands here as a ticket.</p>}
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
                    #{t.id} · {t.team}
                  </span>
                  <span className={`try-status is-${t.status.toLowerCase()}`}>{t.status}</span>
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
      {/* Dawn after the film's night. */}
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

