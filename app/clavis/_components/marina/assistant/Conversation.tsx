"use client";

import "./assistant.css";
import { Orb } from "./Orb";
import { slice, visibleLength } from "./script";

/**
 * Clavis's reply in the bar's panel, as the app draws it: it streams in, the
 * names of buttons and fields are bold, a question back comes with its
 * choices as buttons, and the reply box sits under the conversation. `shown`
 * is how many characters have streamed in (script.ts revealed).
 */
export function Conversation({
  asked,
  reply,
  shown,
  choices,
  chosen,
  onChoose,
  replyBox = false,
}: {
  asked?: string;
  reply: string;
  shown: number;
  choices?: string[];
  chosen?: number;
  onChoose?: (i: number) => void;
  replyBox?: boolean;
}) {
  const done = shown >= visibleLength(reply);
  return (
    <div className="as-convo">
      {asked && <p className="as-asked">{asked}</p>}
      {shown > 0 && (
        <div className="as-reply">
          <Orb size={16} active={!done} />
          <p>
            {slice(reply, shown).map((s, i) => (s.bold ? <b key={i}>{s.text}</b> : <span key={i}>{s.text}</span>))}
          </p>
        </div>
      )}
      {done && choices && (
        <div className="as-choices">
          {choices.map((c, i) =>
            onChoose ? (
              <button key={c} type="button" className="as-choice" data-on={chosen === i || undefined} onClick={() => onChoose(i)}>
                {c}
              </button>
            ) : (
              <span key={c} className="as-choice" data-on={chosen === i || undefined}>
                {c}
              </span>
            ),
          )}
        </div>
      )}
      {replyBox && <div className="as-replybox">Reply to Clavis…</div>}
    </div>
  );
}
