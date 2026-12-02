"use client";

import "./ask.css";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { Plate, PlateInner, SectionHead } from "@/components/Plate";
import { CLAVIS_DEMO_HREF } from "@/lib/booking";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

import { AskBar } from "./marina/assistant/AskBar";
import { Conversation } from "./marina/assistant/Conversation";
import { Guide } from "./marina/assistant/Guide";
import { revealed } from "./marina/assistant/script";
import { useScript } from "./marina/assistant/useScript";
import { useAnchor } from "./marina/cards/parts";

/* ─────────────────────────────────────────────────────────────
   PARKED (2026-11-15), not rendered: the owner asked for the AI first, and
   this plate became the first row of 01 What it runs (desks/assistant.tsx),
   worked on the dashboard's own screen. Kept for reference, as marina/ is.

   02 · ASK CLAVIS: Clavis Assistant, to try. It is on the app's develop
   branch and not in production yet; the owner's call (2026-11-13) is that it
   "comes with the pilot", and the plate says so. Its four rungs are ask,
   show, do and send; three are here, with the app's own words for every
   label (universal-search.tsx, conversation.tsx, lib/guide on develop).
   The demos are scripted on a sample hotel and say so. Money, check-in,
   check-out and cancellations are Show me only in the app, so check-out is
   shown, never done for you.
   ───────────────────────────────────────────────────────────── */

type TabKey = "ask" | "show" | "do";
const TABS: { key: TabKey; label: string }[] = [
  { key: "ask", label: "Ask" },
  { key: "show", label: "Show me" },
  { key: "do", label: "Do it for me" },
];

const ANSWERS: Record<string, { reply: string; choices?: string[] }> = {
  "Who's arriving today?": { reply: "**31 arrivals** today. **4** have no room yet." },
  "Which rooms are ready?": { reply: "**27 rooms** are ready, and **4** more are clean, waiting for inspection." },
  "How do I check a guest out?": {
    reply: "I can **show you**. Check-out takes a payment, so I'll light each button and you press it.",
    choices: ["Show me"],
  },
};
const FIRST = Object.keys(ANSWERS);
/** A reply as a screen reader hears it: the whole line once, not the typing. */
const plain = (s: string) => s.replace(/\*\*/g, "");

const TRUST = [
  "Acts only as you, at your hotel.",
  "Money, check-in and check-out: it shows you; you press.",
  "Nothing is saved until you say yes.",
  "Every look-up is in the audit log.",
];

/* ── Ask ── */
function AskDemo({ onShow }: { onShow: () => void }) {
  const reduced = useReducedMotionSafe();
  const [q, setQ] = useState<string | null>(null);
  const { ms } = useScript(4000, q !== null, reduced);
  const a = q ? ANSWERS[q] : null;
  // The pressed control goes with its view: focus follows to the new view's first one.
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    root.current?.querySelector<HTMLElement>(q ? ".ak-again" : ".as-choice")?.focus();
  }, [q]);
  const ask = (x: string | null) => {
    moved.current = true;
    setQ(x);
  };
  return (
    <div ref={root} className="ak-screen">
      <AskBar typed={q ?? ""} active={!q} />
      {!a ? (
        <div className="as-choices ak-first">
          {FIRST.map((x) => (
            <button key={x} type="button" className="as-choice" onClick={() => ask(x)}>
              {x}
            </button>
          ))}
        </div>
      ) : (
        <div className="ak-convo">
          <Conversation
            asked={q ?? undefined}
            reply={a.reply}
            shown={revealed(a.reply, ms - 300, 38)}
            choices={a.choices}
            onChoose={() => onShow()}
            replyBox
          />
          <button type="button" className="ak-again" onClick={() => ask(null)}>
            Ask something else
          </button>
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {a ? plain(a.reply) : ""}
      </p>
    </div>
  );
}

/* ── Show me: check a guest out, the visitor pressing every button ──
   As in the app, a step moves on only when the lit control is pressed, so the
   stay, the bill and the check-out only ever show what the visitor did. */
const SHOW_STEPS = ["Open the stay", "Settle the bill", "Check out"] as const;
const STOPPED = [
  "Guide stopped. Nothing was changed.",
  "Guide stopped. The stay is open; nothing was changed.",
  "Guide stopped. The bill is paid; the guest is not checked out.",
];

function ShowDemo() {
  const [step, setStep] = useState(0);
  const [stopped, setStopped] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const againRef = useRef<HTMLButtonElement>(null);
  const refs = [useRef<HTMLButtonElement>(null), useRef<HTMLButtonElement>(null), useRef<HTMLButtonElement>(null)];
  const anchor = useAnchor(screen, refs[Math.min(step, 2)], step);
  const done = step >= SHOW_STEPS.length;
  const ended = done || stopped;
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    (ended ? againRef.current : refs[0].current)?.focus();
    // refs are stable; this runs when the guide ends or restarts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended]);
  const press = (i: number) => {
    if (i !== step || stopped) return;
    if (i === SHOW_STEPS.length - 1) moved.current = true;
    setStep(step + 1);
  };
  const stop = () => {
    moved.current = true;
    setStopped(true);
  };
  const restart = () => {
    moved.current = true;
    setStep(0);
    setStopped(false);
  };
  return (
    <div className="ak-screen">
      <AskBar typed="How do I check a guest out?" />
      <div ref={screen} className="ak-app">
        <div className="ak-rooms">
          {["1101", "1102", "1103"].map((r) => (
            <button key={r} ref={r === "1102" ? refs[0] : undefined} type="button" className="ak-room" data-occupied={r !== "1103" || undefined} onClick={() => r === "1102" && press(0)}>
              <b>{r}</b>
              <span>{r === "1103" ? "Ready" : "Occupied"}</span>
            </button>
          ))}
        </div>
        <div className="ak-stay" data-open={step >= 1 || undefined}>
          <p className="ak-stay-head">
            <b>Room 1102</b> · Rohan Mehta · leaves today
          </p>
          <p className="ak-bill">
            Bill <b>₹8,640</b>
            <span data-paid={step >= 2 || undefined}>{step >= 2 ? "Paid" : "Due"}</span>
          </p>
          <div className="ak-stay-btns">
            <button ref={refs[1]} type="button" className="ak-btn" onClick={() => press(1)}>
              Collect ₹8,640
            </button>
            <button ref={refs[2]} type="button" className="ak-btn ak-btn-dark" onClick={() => press(2)}>
              Check out
            </button>
          </div>
        </div>
        {done ? (
          <p className="ak-done">
            <span className="cd-tick">✓</span> Checked out. Room 1102 goes to housekeeping as Dirty.
          </p>
        ) : (
          !stopped && <Guide target={anchor?.box ?? null} hand={anchor?.tip ?? null} step={step + 1} of={3} mode="Show me" onStop={stop} />
        )}
      </div>
      <p className="ak-step-line" aria-live="polite">
        {done ? "Clavis showed the way; you pressed every button." : stopped ? STOPPED[step] : `Step ${step + 1}: ${SHOW_STEPS[step]}. Press the lit button.`}
      </p>
      {ended && (
        <button ref={againRef} type="button" className="ak-again" onClick={restart}>
          Show me again
        </button>
      )}
    </div>
  );
}

/* ── Do it for me: report a fault, Clavis filling it in ── */
const DO_REPLY = "I can report it for you: **Maintenance**, room **1104**, **Plumbing**.";

function DoDemo() {
  const reduced = useReducedMotionSafe();
  const [phase, setPhase] = useState<"ask" | "fill" | "saved" | "not">("ask");
  const { ms: askMs } = useScript(2200, phase === "ask", reduced);
  const { ms } = useScript(2600, phase === "fill", reduced);
  const screen = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLSpanElement>(null);
  const catRef = useRef<HTMLSpanElement>(null);
  const noteRef = useRef<HTMLSpanElement>(null);
  const yesRef = useRef<HTMLButtonElement>(null);
  const filling = phase === "fill" && ms < 2200;
  const at = ms < 700 ? 0 : ms < 1400 ? 1 : ms < 2200 ? 2 : 3;
  const target = [roomRef, catRef, noteRef, yesRef][at];
  const anchor = useAnchor(screen, target, `${phase}-${at}`);
  const show = (s: string, from: number) => (ms >= from ? s : "");
  // The pressed control goes with its view: focus follows to the new view.
  const root = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    root.current?.querySelector<HTMLElement>(phase === "ask" ? ".as-choice" : phase === "fill" ? ".ak-app" : ".ak-again")?.focus();
  }, [phase]);
  const go = (p: typeof phase) => {
    moved.current = true;
    setPhase(p);
  };
  const status =
    phase === "fill"
      ? ms >= 2200
        ? "Clavis filled in room 1104, Plumbing, Leak under the basin. Save this now?"
        : "Clavis is filling in the report."
      : phase === "saved"
        ? "Saved, through Clavis Assistant."
        : phase === "not"
          ? "Nothing was saved."
          : "";
  return (
    <div ref={root} className="ak-screen">
      <AskBar typed="report a leak in 1104" />
      {phase === "ask" ? (
        <div className="ak-convo">
          <Conversation reply={DO_REPLY} shown={revealed(DO_REPLY, askMs - 200, 38)} choices={["Do it for me"]} onChoose={() => go("fill")} />
        </div>
      ) : (
        <div ref={screen} className="ak-app" tabIndex={-1}>
          <p className="ak-form-head">Report a fault</p>
          <label className="cd-field">
            <span>Room</span>
            <span ref={roomRef} className="cd-input">
              {show("1104", 500)}
            </span>
          </label>
          <label className="cd-field">
            <span>Category</span>
            <span ref={catRef} className="cd-input">
              {show("Plumbing", 1200)}
            </span>
          </label>
          <label className="cd-field">
            <span>Note</span>
            <span ref={noteRef} className="cd-input">
              {show("Leak under the basin", 2000)}
            </span>
          </label>
          {phase === "fill" && ms >= 2200 && (
            <div className="cd-confirm" data-on>
              <p>Save this now?</p>
              <span className="cd-btns">
                <button ref={yesRef} type="button" className="cd-yes" onClick={() => go("saved")}>
                  Yes, save
                </button>
                <button type="button" className="cd-no" onClick={() => go("not")}>
                  Not now
                </button>
              </span>
            </div>
          )}
          {phase === "saved" && (
            <p className="ak-done">
              <span className="cd-tick">✓</span> Saved · Rahul · Front office, through Clavis Assistant
            </p>
          )}
          {phase === "not" && <p className="ak-done">Nothing was saved.</p>}
          {phase === "fill" && <Guide target={anchor?.box ?? null} hand={filling ? (anchor?.tip ?? null) : null} step={Math.min(at + 1, 4)} of={4} mode="Do it for me" acting={filling} />}
        </div>
      )}
      {(phase === "saved" || phase === "not") && (
        <button type="button" className="ak-again" onClick={() => go("ask")}>
          Try it again
        </button>
      )}
      <p className="sr-only" aria-live="polite">
        {status}
      </p>
    </div>
  );
}

export function ClavisAskClavis() {
  const [tab, setTab] = useState<TabKey>("ask");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const select = (j: number) => {
    setTab(TABS[j].key);
    tabRefs.current[j]?.focus();
  };
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.key === tab);
    const n = TABS.length;
    const j = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (j === undefined) return;
    e.preventDefault();
    select(j);
  };
  return (
    <Plate id="ask" tone="ink" index="02">
      <PlateInner>
        <SectionHead
          index="02"
          label="Clavis Assistant"
          headline={["Ask it.", "It shows you, or does it."]}
          kicker="Comes with the pilot. The search bar on every page is its front door: ask, and Clavis answers, lights the way, or fills it in on your screen."
          className="mb-12 md:mb-16"
        />
        <div className="ak-grid">
          <div>
            <div role="tablist" aria-label="Clavis Assistant demos" className="try-tabs" onKeyDown={onTabKey}>
              {TABS.map((t, i) => (
                <button
                  key={t.key}
                  ref={(el) => {
                    tabRefs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`ak-tab-${t.key}`}
                  aria-selected={tab === t.key}
                  aria-controls="ak-stage"
                  tabIndex={tab === t.key ? 0 : -1}
                  onClick={() => setTab(t.key)}
                  className={tab === t.key ? "is-on" : ""}
                >
                  {t.label}
                  {tab === t.key && <span aria-hidden className="try-tab-bar" />}
                </button>
              ))}
            </div>
            <div id="ak-stage" role="tabpanel" aria-labelledby={`ak-tab-${tab}`} className="ak-stage">
              {tab === "ask" && <AskDemo onShow={() => select(1)} />}
              {tab === "show" && <ShowDemo />}
              {tab === "do" && <DoDemo />}
            </div>
            <p className="ak-label">Clavis Assistant · comes with the pilot · Scripted demo · sample hotel</p>
          </div>
          <div className="ak-side">
            <ul className="ak-trust">
              {TRUST.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <ClavisWaitlistButton href={CLAVIS_DEMO_HREF} />
          </div>
        </div>
      </PlateInner>
    </Plate>
  );
}
