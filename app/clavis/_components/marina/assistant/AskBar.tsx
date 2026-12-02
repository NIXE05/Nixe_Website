"use client";

import "./assistant.css";
import { Orb } from "./Orb";

/**
 * The search bar at the top of every Clavis page, which is also Clavis
 * Assistant's front door: the placeholder, what has been typed, and, once
 * typing stops, the row that hands the sentence to the Assistant. Drawn from
 * the app (universal-search.tsx); the wording is the app's.
 */
export function AskBar({ typed, row = false, active = false }: { typed: string; row?: boolean; active?: boolean }) {
  return (
    <div className="as-ask">
      <div className="as-bar" data-active={active || undefined}>
        <Orb size={18} active={active} />
        <span className="as-bar-text">
          {typed ? typed : <span className="as-ph">Search, or ask Clavis…</span>}
          {active && <i className="as-caret" />}
        </span>
        <kbd className="as-kbd">⌘K</kbd>
      </div>
      {row && typed && (
        <div className="as-row">
          <Orb size={14} />
          <span>
            Ask Clavis: <q>{typed}</q>
          </span>
        </div>
      )}
    </div>
  );
}
