"use client";

/**
 * Lets a CTA tell the Contact form why the visitor is arriving, so the enquiry
 * lands already labelled instead of blank.
 *
 * Two routes in, because there are two kinds of caller:
 *  - Same page (the hero CTA, each Services panel's ask): a custom event.
 *    Hero, Services and Contact are siblings under a server component, so a
 *    one-line event is cheaper than threading a context provider through the
 *    page for one string.
 *  - Another page (the /regia demo and /pico beta CTAs): a `?intent=` query
 *    param, since an event cannot survive a navigation. Link to
 *    `/?intent=<value>#contact`.
 */
import { INTENT_VALUES, type IntentValue } from "./intents";

export type { IntentValue };

export const INTENT_EVENT = "nixe:intent";

/** The whitelist lives in lib/intents.ts, shared with the server route. */
const VALID = INTENT_VALUES;

export function requestIntent(value: IntentValue): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(INTENT_EVENT, { detail: value }));
}

/**
 * Reads `?intent=` from the current URL. Returns null for anything not on the
 * list, so a hand-edited URL can't push an unknown value into the form.
 */
export function readIntentFromUrl(): IntentValue | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("intent");
  return VALID.includes(raw as IntentValue) ? (raw as IntentValue) : null;
}
