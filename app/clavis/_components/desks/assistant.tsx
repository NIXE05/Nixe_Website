/* 01 What it runs, first row: Clavis Assistant on the front desk's own dashboard (desks/scenes.tsx has the model).

   It "comes with the pilot" (the owner's call, 2026-11-13): it is on the app's
   develop branch, not production, and the row says so. What is drawn is the
   app's own, word for word (develop, 2026-11-15):
   - The search bar is its front door: "Search, or ask Clavis…", its orb at
     the end (components/search/universal-search.tsx). Pressed, the panel
     opens with "Ask Clavis", the welcome line and the first questions
     (FIRST_QUESTIONS, components/assistant/conversation.tsx). Two are here;
     the third is a job, typed, so that Do it for me can be tried.
   - Before a guide plays, the panel says which it is, in MODE_LINES
     (ask-clavis-store.ts), then steps aside. While it plays, the bar says
     "Clavis is showing you: …" or "Clavis is filling this in for you…", a
     glow runs round the screen, and the pill says the mode and the step
     (lib/guide/light.ts).
   - Show me lights each control and waits for the press: check-out takes a
     payment, so Clavis never does it for you. Do it for me presses and types
     itself, then asks "Save this now?" with "Yes, save" and "Not now", and
     nothing is saved without the yes (lib/guide/player.ts). The towels job
     is the app's own example of one (api/src/assistant/guide.spec.ts).
   - An answer is in the panel only: the Assistant does not light the board
     for a question, so nothing is lit for one here.
   The hotel's figures are the capture's: 2002 is the one room ready, 2010 is
   being cleaned, 21 rooms need cleaning, 1001 and 2014 leave today, and 1002
   is occupied. The guests' names are the capture's invented ones; the bill
   is invented. */

import "../marina/assistant/assistant.css";

import type { CSSProperties } from "react";

import { segments } from "../marina/assistant/script";
import { at, box, type Rect } from "./camera";
import type { Beat, Note, Scene, Show } from "./scenes";

const on = (b: boolean) => b || undefined;

const BAR: Rect = { x: 480, y: 20, w: 1066, h: 73 };
/** The bar, its panel and the room grid under them: where the row rests, and where an answer is read. */
const ASK: Rect = { x: 470, y: 10, w: 1300, h: 700 };
const RIGHT: Rect = { x: 1660, y: 560, w: 700, h: 620 };
const ROOM: Rect = { x: 600, y: 600, w: 720, h: 580 };

const PANEL = { x: 480, y: 104 } as const;
const CHIPS = [
  { q: "Which rooms are ready?", w: 312 },
  { q: "How do I check a guest out?", w: 372 },
  { q: "Send two extra towels to 1002", w: 400 },
] as const;
const chip = (i: number): Rect => ({ x: PANEL.x + 30, y: PANEL.y + 172 + i * 64, w: CHIPS[i].w, h: 50 });

const STAY = { x: 1690, y: 812 } as const;
// No "₹" in a label: the cursor and the phone's buttons set labels in fonts without it, and the first fallback for it
// cost WebKit two frames of 80 to 150 ms (measured 2026-11-15). The drawn button keeps the app's "Collect ₹8,640".
const CARD = { x: 640, y: 716 } as const;

const REPLY = {
  ask: "**2002** is the one room ready. **21** rooms need cleaning, and **2010** is being cleaned now.",
  // MODE_LINES, said before a guide plays.
  show: "**Show me:** I'll light up each button on your screen, one at a time. You press it.",
  do: "**Do it for me:** I'll fill this in on your screen myself. Nothing is saved until you say yes.",
};

/* Phases: 0 the bar, 1 the panel. Ask 10. Show me 20 (the heads-up), 22 to 24 the guide's three steps, 25 done.
   Do it for me 30 (the heads-up), 32 to 34 Clavis at work, 35 "Save this now?", 36 saved, 37 not. */
const branch = (p: number) => (p >= 30 ? "do" : p >= 20 ? "show" : p >= 10 ? "ask" : null);
const showing = (p: number) => p >= 22 && p <= 24;
const doing = (p: number) => p >= 32 && p <= 35;

/** A reply as the panel streams it in, word by word, its button names in bold. */
function Words({ text, play }: { text: string; play: boolean }) {
  let i = 0;
  return (
    <>
      {segments(text).flatMap((s, si) =>
        // Each word keeps the space after it (no lookbehind: iOS 15 cannot parse one).
        s.text.split(" ").map((w, j, all) => {
          const word = j < all.length - 1 ? `${w} ` : w;
          if (!word) return null;
          const k = i++;
          return (
            <span key={`${si}-${k}`} className="dk-w" data-on={on(play)} style={{ ["--i" as string]: k } as CSSProperties}>
              {s.bold ? <b>{word}</b> : word}
            </span>
          );
        }),
      )}
    </>
  );
}

const Orb = ({ style }: { style: CSSProperties }) => <i className="dk-orb" style={style} />;

function Bar({ phase }: { phase: number }) {
  const open = phase === 1 || phase === 10 || phase === 20 || phase === 30;
  const text = showing(phase) ? "Clavis is showing you: Check a guest out…" : doing(phase) ? "Clavis is filling this in for you…" : "Search, or ask Clavis…";
  return (
    <div className="dk-ab" data-open={on(open)} style={box(BAR.x, BAR.y, BAR.w, BAR.h)}>
      <svg className="dk-ab-lens" style={at(38, 22, 30, 30)} viewBox="0 0 24 24" aria-hidden>
        <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M15.5 15.5 L21 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="dk-ab-text" style={at(82, 0)}>
        {text}
        {open && <i className="dk-ab-caret" />}
      </span>
      <kbd className="dk-ab-kbd" style={at(936, 21, 48, 32)}>
        ⌘K
      </kbd>
      <Orb style={at(1000, 14, 46, 46)} />
    </div>
  );
}

function Panel({ phase }: { phase: number }) {
  const b = branch(phase);
  const welcome = phase === 1;
  const convo = phase === 10 || phase === 20 || phase === 30;
  const asked = b === "do" ? CHIPS[2].q : b === "show" ? CHIPS[1].q : CHIPS[0].q;
  const reply = b === "do" ? REPLY.do : b === "show" ? REPLY.show : REPLY.ask;
  return (
    <div className="dk-ap" data-on={on(welcome || convo)} style={box(PANEL.x, PANEL.y, 1066, 380)}>
      <Orb style={at(30, 24, 34, 34)} />
      <p className="dk-ap-title" style={at(76, 26)}>
        Ask Clavis
      </p>
      <span className="dk-ap-ghost" data-on={on(convo)} style={at(884, 22, 128, 44)}>
        Start over
      </span>
      <span className="dk-ap-x" style={at(1022, 24, 26, 40)}>
        ×
      </span>
      <div className="dk-ap-view" data-on={on(welcome)}>
        <p className="dk-ap-line" style={at(30, 84, 1000)}>
          Type a room, a guest or a page — or ask about a guest, a room, or how to do something in Clavis.
        </p>
        {CHIPS.map((c, i) => (
          <span key={c.q} className="dk-ap-chip" style={at(30, 172 + i * 64, c.w, 50)}>
            {c.q}
          </span>
        ))}
      </div>
      <div className="dk-ap-view" data-on={on(convo)}>
        <p className="dk-ap-asked" style={{ ...at(0, 86), right: "calc(30 * var(--u))", left: "auto" }}>
          {asked}
        </p>
        <Orb style={at(30, 160, 30, 30)} />
        <p className="dk-ap-reply" style={at(76, 156, 950)}>
          {/* Keyed by branch, so each answer streams in afresh. */}
          <Words key={b ?? "none"} text={reply} play={convo} />
        </p>
        <p className="dk-ap-box" style={at(0, 310, 1066, 70)}>
          <span style={at(30, 22)}>Reply to Clavis…</span>
          <i style={at(1004, 15, 40, 40)}>↑</i>
        </p>
      </div>
    </div>
  );
}

/* Show me: 1001 leaves today. */
function Stay({ phase }: { phase: number }) {
  const paid = phase >= 24;
  const out = phase >= 25;
  return (
    <>
      <i className="dk-sel" data-on={on(phase >= 23 && phase <= 25)} style={box(1692, 692, 630, 48)} />
      <span className="dk-out" data-on={on(out && phase <= 29)} style={box(2206, 694, 118, 36)}>
        checked out
      </span>
      <div className="dk-pop" data-on={on(phase >= 23 && phase <= 25)} style={box(STAY.x, STAY.y, 640, 300)}>
        <p className="dk-pop-title" style={at(26, 22)}>
          Room 1001 <span>· Ananya Iyer · leaves today</span>
        </p>
        <i className="dk-rule" style={at(26, 70, 588, 1.5)} />
        <p className="dk-st-bill" style={at(26, 94)}>
          Bill <b>₹8,640</b>
        </p>
        <span className="dk-st-due" data-paid={on(paid)} style={at(492, 100, 96, 36)}>
          {paid ? "Paid" : "Due"}
        </span>
        <p className="dk-formc" data-on={on(out)} style={at(26, 166, 588, 26)}>
          ✓ Checked out. 1001 goes to housekeeping as dirty.
        </p>
        <span className="dk-st-btn" data-done={on(paid)} style={at(26, 220, 280, 56)}>
          Collect ₹8,640
        </span>
        <span className="dk-st-btn is-dark" data-done={on(out)} style={at(318, 220, 296, 56)}>
          Check out
        </span>
      </div>
    </>
  );
}

/* Do it for me: two extra towels to 1002. Clavis presses and types; the save is the visitor's. */
const DO_RING: Record<number, Rect> = {
  32: { x: CARD.x + 26, y: CARD.y + 84, w: 140, h: 48 },
  33: { x: CARD.x + 26, y: CARD.y + 222, w: 588, h: 56 },
  34: { x: CARD.x + 404, y: CARD.y + 296, w: 210, h: 52 },
};

function Towels({ phase }: { phase: number }) {
  const open = phase >= 32 && phase <= 37;
  const ring = DO_RING[phase];
  return (
    <>
      <i className="dk-sel" data-on={on(open)} style={box(699, 617, 50, 87)} />
      <div className="dk-pop" data-on={on(open)} style={box(CARD.x, CARD.y, 640, 430)}>
        <p className="dk-pop-title" style={at(26, 22)}>
          Room 1002
        </p>
        <span className="dk-chip is-blue" style={at(462, 22, 152, 34)}>
          Occupied
        </span>
        {["Clean", "Maintenance", "Move room"].map((t, i) => (
          <span key={t} className="dk-st-btn" data-pressed={on(i === 0 && phase >= 33)} style={at([26, 178, 390][i], 84, [140, 200, 170][i], 48)}>
            {t}
          </span>
        ))}
        <div className="dk-ap-view" data-on={on(phase >= 33)}>
          <p className="dk-tw-label" style={at(26, 160)}>
            Housekeeping request · Note
          </p>
          <p className="dk-tw-input" style={at(26, 222, 588, 56)}>
            <b data-on={on(phase >= 34)}>Two extra towels</b>
          </p>
          <span className="dk-st-btn" data-pressed={on(phase >= 36)} style={at(404, 296, 210, 52)}>
            Send request
          </span>
        </div>
        <div className="dk-ap-view" data-on={on(phase === 35)}>
          <p className="dk-tw-ask" style={at(26, 370)}>
            Save this now?
          </p>
          <span className="dk-st-btn is-dark" style={at(346, 356, 130, 52)}>
            Yes, save
          </span>
          <span className="dk-st-btn" style={at(486, 356, 128, 52)}>
            Not now
          </span>
        </div>
        <p className="dk-formc" data-on={on(phase === 36)} style={at(26, 368, 588, 26)}>
          ✓ Saved · Meera Iyer · Front desk, through Clavis Assistant
        </p>
        <p className="dk-tw-not" data-on={on(phase === 37)} style={at(26, 358, 588)}>
          Clavis didn&apos;t save it. The form is still open, so you can check it and press save yourself.
        </p>
      </div>
      {ring && <i key={phase} className="dk-gring" style={box(ring.x - 6, ring.y - 6, ring.w + 12, ring.h + 12)} />}
    </>
  );
}

function Layer({ phase }: Show) {
  return (
    <>
      <Bar phase={phase} />
      <Panel phase={phase} />
      <Stay phase={phase} />
      <Towels phase={phase} />
    </>
  );
}

/** The guide's own chrome, over the page as the app lays it: the glow round the screen and the pill. */
function Chrome({ phase }: Show) {
  const mode = showing(phase) ? "Show me" : doing(phase) ? "Do it for me" : null;
  const n = showing(phase) ? phase - 21 : Math.min(phase - 31, 3);
  // Clavis's turn: brighter, with Take over in the pill; at the save it is the person's again.
  const acting = phase >= 32 && phase <= 34;
  return (
    <>
      <i className="dk-gframe" data-on={on(!!mode)} data-acting={on(acting)} />
      <p className="dk-gpill" data-on={on(!!mode)}>
        <i />
        <b>{mode ?? "Show me"}</b>
        <span>Step {mode ? n : 1} of 3</span>
        {acting && <em>Take over</em>}
        <em>Stop</em>
      </p>
    </>
  );
}

const NOTES: Record<string, Note> = {
  ask: { label: "Asked · Which rooms are ready?", text: "2002 is the one room ready. 21 rooms need cleaning, and 2010 is being cleaned now." },
  show: { label: "Show me · A check-out", text: "Clavis lit each button. You pressed every one: the payment and the check-out stayed yours." },
  saved: { label: "Do it for me · Towels to 1002", text: "Clavis filled it in on the screen. Nothing was saved until you said yes." },
  not: { label: "Do it for me · Not now", text: "You said not now, so nothing was saved." },
};

const toPanel: readonly Beat[] = [{ at: 0, phase: 1, cam: ASK, note: null }];
/** After a guide, the camera draws back to the whole screen: the result stays in sight, and the bar to ask again
 *  comes back into it (zoomed on the result, the bar was off the screen and could not be pressed). */
const back: readonly Beat[] = [{ at: 2600, cam: null, ms: 1500 }];
const again = { hit: { r: BAR, round: 36 }, label: "Ask Clavis something else", go: "pick", then: toPanel };

export const assistant: Scene = {
  rest: ASK,
  steps: {
    start: { say: "Press the search bar: it is where you ask Clavis.", acts: [{ hit: { r: BAR, round: 36 }, label: "Ask Clavis", go: "pick", then: [{ at: 0, phase: 1 }] }] },
    pick: {
      say: "Pick one, as if you had typed it.",
      acts: [
        { hit: { r: chip(0), round: 12 }, label: CHIPS[0].q, go: "asked", then: [{ at: 0, phase: 10 }, { at: 1300, note: NOTES.ask }] },
        { hit: { r: chip(1), round: 12 }, label: CHIPS[1].q, go: "show1", then: [{ at: 0, phase: 20 }, { at: 2300, phase: 22, cam: RIGHT, ms: 1200 }] },
        {
          hit: { r: chip(2), round: 12 },
          label: CHIPS[2].q,
          go: "save",
          then: [
            { at: 0, phase: 30 },
            { at: 2300, phase: 32, cam: ROOM, ms: 1200, say: "Clavis is filling this in for you…" },
            { at: 3400, phase: 33 },
            { at: 4400, phase: 34 },
            { at: 5600, phase: 35 },
          ],
        },
      ],
    },
    asked: { say: "Press Start over to ask something else.", acts: [{ hit: { r: { x: PANEL.x + 884, y: PANEL.y + 22, w: 128, h: 44 }, round: 10 }, label: "Start over", go: "pick", then: toPanel }] },
    show1: { say: "Clavis lights the way. Press 1001, leaving today.", acts: [{ hit: { r: { x: 1692, y: 692, w: 630, h: 48 }, round: 24 }, label: "Open 1001's stay", go: "show2", then: [{ at: 0, phase: 23 }] }] },
    show2: { say: "Press Collect: the bill is paid first.", acts: [{ hit: { r: { x: STAY.x + 26, y: STAY.y + 220, w: 280, h: 56 }, round: 12 }, label: "Collect the bill", go: "show3", then: [{ at: 0, phase: 24 }] }] },
    show3: {
      say: "Now press Check out.",
      acts: [{ hit: { r: { x: STAY.x + 318, y: STAY.y + 220, w: 296, h: 56 }, round: 12 }, label: "Check out", go: "shown", then: [{ at: 0, phase: 25 }, { at: 400, note: NOTES.show }, ...back] }],
    },
    shown: { say: "Press the search bar to ask something else.", acts: [again] },
    save: {
      say: "It asks before saving. Yes, save, or not now?",
      acts: [
        { hit: { r: { x: CARD.x + 346, y: CARD.y + 356, w: 130, h: 52 }, round: 12 }, label: "Yes, save", go: "done", then: [{ at: 0, phase: 36 }, { at: 350, note: NOTES.saved }, ...back] },
        { hit: { r: { x: CARD.x + 486, y: CARD.y + 356, w: 128, h: 52 }, round: 12 }, label: "Not now", go: "done", then: [{ at: 0, phase: 37 }, { at: 350, note: NOTES.not }, ...back] },
      ],
    },
    done: { say: "Press the search bar to ask something else.", acts: [again] },
  },
  ticks: [null, null, null],
  Layer,
  Chrome,
  caption: "The app's own screen · Clavis Assistant drawn over it · comes with the pilot · scripted",
};
