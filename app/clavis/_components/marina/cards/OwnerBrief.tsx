"use client";

import { AskBar } from "../assistant/AskBar";
import { Conversation } from "../assistant/Conversation";
import { revealed } from "../assistant/script";
import { useScript } from "../assistant/useScript";
import { MORNING, formatINR, occupancyLine, tonight } from "../hotel";
import { AppFrame, type CardProps } from "./parts";

/**
 * 06:30, the owner's morning, from the pieces Clavis really shows. Each
 * surface shows only what it shows in the app: the phone's Today (greeting,
 * "Needs you", the tiles, the last close; the phone has no Assistant), and the
 * web dashboard's line with Ask Clavis. The Assistant is only on the app's
 * develop branch, so it is labelled as coming with the pilot, as everywhere
 * on the page. Nothing here is written by AI or sent to anyone: it is what the
 * owner sees when they look.
 */
const M = tonight("morning");
const ASK = "Who's arriving today?";
const REPLY = `**${MORNING.arrivals} arrivals** today. **${MORNING.noRoomYet}** have no room yet.`;
const FIRST = ["Who's arriving today?", "Which rooms are ready?", "How do I check a guest out?"];

/** `only="desk"`: the dashboard's line alone, without the phone (the old night's morning, corridor/CorridorStage). */
export function OwnerBrief({ active, reduced, only }: CardProps & { only?: "desk" }) {
  const { ms } = useScript(2800, active, reduced);
  const asked = ms >= 900;
  return (
    <div aria-hidden className="cd-brief">
      <div className="cd-phone" hidden={only === "desk" || undefined}>
        <span className="cd-notch" />
        <p className="cd-ph-eyebrow">Clavis Hotel · Sat 14 Nov</p>
        <p className="cd-ph-hello">Good morning, Meera</p>
        <p className="cd-ph-label">Needs you</p>
        <div className="cd-ph-need">
          <b>{MORNING.approvals} approvals waiting</b>
          <span>Someone is held up until you answer.</span>
        </div>
        <ul className="cd-ph-tiles">
          <li>
            <span>Occupancy</span>
            <b>{M.pct}%</b>
          </li>
          <li>
            <span>Taken today</span>
            <b>{formatINR(MORNING.takenToday)}</b>
          </li>
          <li>
            <span>Arrivals today</span>
            <b>{MORNING.arrivals}</b>
          </li>
          <li>
            <span>Departures today</span>
            <b>{MORNING.departures}</b>
          </li>
        </ul>
        <p className="cd-ph-foot">Last night closed at 2:00 am.</p>
      </div>

      <div className="cd-desk" data-on={ms >= 300 || undefined}>
        <AppFrame title="Dashboard">
          <p className="cd-hello">Good morning, Meera</p>
          <p className="cd-line">{occupancyLine(M)}</p>
          <AskBar typed={asked ? ASK : ""} active={!asked} />
          {!asked ? (
            <div className="as-choices cd-first">
              {FIRST.map((q, i) => (
                <span key={q} className="as-choice" data-on={(i === 0 && ms >= 700) || undefined}>
                  {q}
                </span>
              ))}
            </div>
          ) : (
            <Conversation reply={REPLY} shown={revealed(REPLY, ms - 1200, 32)} />
          )}
        </AppFrame>
        <p className="cd-label cd-brief-label">Clavis Assistant · comes with the pilot</p>
      </div>
    </div>
  );
}
