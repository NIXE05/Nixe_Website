/**
 * The timing behind the drawn Clavis Assistant: a reply that streams in word
 * by word with its button names in bold (the app writes **Name** and the
 * panel draws it bold), and a sequence of steps keyed to a clock. Pure, so
 * `node --test` loads it as it is; the React clock is useScript.ts.
 */

export type Segment = { text: string; bold: boolean };

/** The text split at its **bold** markers, markers removed. */
export function segments(text: string): Segment[] {
  return text
    .split("**")
    .map((part, i) => ({ text: part, bold: i % 2 === 1 }))
    .filter((s) => s.text.length > 0);
}

export function visibleLength(text: string): number {
  return segments(text).reduce((n, s) => n + s.text.length, 0);
}

/** How many characters show after `ms`, streaming at `cps` characters a second. */
export function revealed(text: string, ms: number, cps = 40): number {
  if (ms <= 0) return 0;
  return Math.min(visibleLength(text), Math.floor((ms / 1000) * cps));
}

/** The first `n` visible characters, still split into plain and bold, so a marker is never drawn half-open. */
export function slice(text: string, n: number): Segment[] {
  const out: Segment[] = [];
  let left = n;
  for (const s of segments(text)) {
    if (left <= 0) break;
    out.push({ text: s.text.slice(0, left), bold: s.bold });
    left -= s.text.length;
  }
  return out;
}

/** The last step whose time has come, or -1 before the first. */
export function stepAt(steps: readonly { at: number }[], ms: number): number {
  let index = -1;
  steps.forEach((s, i) => {
    if (s.at <= ms) index = i;
  });
  return index;
}
