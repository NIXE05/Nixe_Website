"use client";

import { useRef } from "react";

import { AskBar } from "../assistant/AskBar";
import { Conversation } from "../assistant/Conversation";
import { Guide } from "../assistant/Guide";
import { revealed } from "../assistant/script";
import { useScript } from "../assistant/useScript";
import { storyOf } from "../hotel";
import { AppFrame, useAnchor, type CardProps } from "./parts";

/**
 * 00:57, guidance at the desk (2026-11-19: the guest's own request went to WhatsApp at 00:50): the desk asks
 * Clavis in the search bar to log a repair for 307, and Clavis Assistant does the job on the screen. As in the app's "Do it for
 * me": the person chooses it; Clavis types under the amber glow, its hand
 * moving field to field; then it asks "Save this now?" and the person says
 * yes; the audit log records the save as the person's, through Clavis
 * Assistant. Scripted on a sample hotel, and it says so.
 */
const T = {
  typed: 900,
  row: 1000,
  reply: 1300,
  choices: 2700,
  chosen: 3300,
  form: 3600,
  room: 4500,
  step2: 4900,
  request: 5700,
  confirm: 6200,
  yes: 6900,
  saved: 7200,
  audit: 7800,
  total: 8600,
} as const;

const typedAt = (text: string, ms: number, from: number, dur: number) => text.slice(0, Math.max(0, Math.min(text.length, Math.floor(((ms - from) / dur) * text.length))));

export function AssistantCard({ active, reduced, floor }: CardProps) {
  const { ms, replay } = useScript(T.total, active, reduced);
  const room = storyOf(floor).request;
  const ASK = `log a repair: AC in ${room} not cooling`;
  const REPLY = `I can raise a maintenance request for **${room}**.`;
  const screen = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLSpanElement>(null);
  const requestRef = useRef<HTMLSpanElement>(null);
  const yesRef = useRef<HTMLSpanElement>(null);

  const inForm = ms >= T.form;
  const step = ms >= T.confirm ? 3 : ms >= T.step2 ? 2 : 1;
  const target = step === 3 ? yesRef : step === 2 ? requestRef : roomRef;
  const anchor = useAnchor(screen, target, `${inForm}-${step}`);
  const acting = inForm && ms < T.confirm;
  const saved = ms >= T.saved;

  return (
    <div className="cd-assist">
      <AppFrame title="Maintenance · Request">
        <AskBar typed={typedAt(ASK, ms, 0, T.typed)} row={ms >= T.row && ms < T.reply} active={ms < T.choices} />
        <div ref={screen} className="cd-assist-screen">
          {!inForm ? (
            <Conversation
              asked={ms >= T.reply ? ASK : undefined}
              reply={REPLY}
              shown={revealed(REPLY, ms - T.reply, 35)}
              choices={ms >= T.choices ? ["Do it for me", "Show me"] : undefined}
              chosen={ms >= T.chosen ? 0 : undefined}
            />
          ) : (
            <div className="cd-form">
              <p className="cd-form-head">New maintenance request</p>
              <label className="cd-field">
                <span>Room</span>
                <span ref={roomRef} className="cd-input">
                  {typedAt(room, ms, T.room, 300)}
                </span>
              </label>
              <label className="cd-field">
                <span>Issue</span>
                <span ref={requestRef} className="cd-input">
                  {typedAt("AC not cooling", ms, T.request, 450)}
                </span>
              </label>
              <div className="cd-confirm" data-on={ms >= T.confirm || undefined}>
                <p>Save this now?</p>
                <span className="cd-btns">
                  <span ref={yesRef} className="cd-yes" data-pressed={ms >= T.yes || undefined}>
                    Yes, save
                  </span>
                  <span className="cd-no">Not now</span>
                </span>
              </div>
              <p className="cd-toast" data-on={saved || undefined}>
                <span className="cd-tick">✓</span> Sent to maintenance
              </p>
            </div>
          )}
          {inForm && !saved && (
            <Guide
              target={anchor?.box ?? null}
              hand={acting ? (anchor?.tip ?? { x: 50, y: 88 }) : null}
              step={step}
              of={3}
              mode="Do it for me"
              acting={acting}
              pressing={(ms >= T.room - 120 && ms < T.room + 60) || (ms >= T.request - 120 && ms < T.request + 60)}
            />
          )}
        </div>
        <p className="cd-audit" data-on={ms >= T.audit || undefined}>
          Audit log · Priya · Front desk, through Clavis Assistant
        </p>
      </AppFrame>
      <div className="cd-assist-foot">
        <span className="cd-label">Clavis Assistant · comes with the pilot · Scripted demo · sample hotel</span>
        {active && !reduced && ms >= T.total && (
          <button type="button" className="cd-replay" onClick={replay}>
            Replay
          </button>
        )}
      </div>
    </div>
  );
}
