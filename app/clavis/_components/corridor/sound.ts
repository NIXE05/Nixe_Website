"use client";

import { useEffect, useState } from "react";

/**
 * The night's sounds, synthesised with Web Audio (no files to load): the
 * lights coming on, the passport scanner, the air the camera moves through as
 * it follows the light up to 304, a key card's chime at the lock, the door's
 * latch, a request's ping, porcelain on a room-service tray, a tick as the
 * night audit runs, the shimmer of light turning into a screen, and dawn. Off by default (the owner's call,
 * 2026-10-19); the visitor turns them on with the speaker toggle. The choice
 * is remembered per browser.
 *
 * A browser lets audio start only from a gesture, so the context is created
 * and woken from one: the toggle's click or, when "on" was remembered, the
 * visitor's first press or key. Until it is running, cues are dropped, not
 * queued: a suspended context's clock stands still, and everything scheduled
 * on it would play at once when it woke.
 */

export type Cue = "light" | "scan" | "chime" | "latch" | "whoosh" | "rise" | "ping" | "clink" | "tick" | "swell";

const KEY = "clavis-sound";
const EVENT = "clavis:sound";
/** The gestures that may wake the audio. A touch's pointerdown does not count
 *  everywhere, so its pointerup is listened for too. */
const GESTURES = ["pointerdown", "pointerup", "keydown"] as const;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let on = false;
let armed = false;

function readPref(): boolean {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
  }
  return ctx;
}

/** Create the audio, or wake it. Only ever called from a gesture. */
function wake() {
  const c = audio();
  if (c && c.state !== "running") c.resume().catch(() => {});
}

/** Wake the audio at the visitor's next gesture, and keep listening until it
 *  runs: the first one may not be one the browser accepts. */
function arm() {
  if (armed) return;
  armed = true;
  const go = () => {
    if (ctx?.state === "running") {
      GESTURES.forEach((t) => window.removeEventListener(t, go, true));
      armed = false;
    } else if (on) wake();
  };
  GESTURES.forEach((t) => window.addEventListener(t, go, true));
}

export function soundOn(): boolean {
  return on;
}

export function setSound(next: boolean) {
  on = next;
  try {
    localStorage.setItem(KEY, next ? "on" : "off");
  } catch {
    /* storage blocked */
  }
  if (next) {
    wake();
    arm();
  } else {
    // Off: let the audio device sleep rather than render silence.
    ctx?.suspend().catch(() => {});
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
}

/** The toggle's state, in step across every toggle on the page. */
export function useSound(): [boolean, () => void] {
  const [state, setState] = useState(false);
  useEffect(() => {
    on = readPref();
    setState(on);
    // Remembered "on": the audio can only start at the visitor's first gesture.
    if (on) arm();
    const h = (e: Event) => setState((e as CustomEvent<boolean>).detail);
    window.addEventListener(EVENT, h);
    return () => window.removeEventListener(EVENT, h);
  }, []);
  return [state, () => setSound(!on)];
}

function noise(c: AudioContext, seconds: number): AudioBuffer {
  const b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * seconds)), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function burst(c: AudioContext, at: number, dur: number, type: BiquadFilterType, freq: number, q: number, gain: number) {
  const src = c.createBufferSource();
  src.buffer = noise(c, dur);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(f).connect(g).connect(master!);
  src.start(at);
  src.stop(at + dur + 0.02);
}

function tone(c: AudioContext, at: number, freq: number, dur: number, gain: number, type: OscillatorType = "sine") {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master!);
  o.start(at);
  o.stop(at + dur + 0.05);
}

/** Play a cue, if sound is on and the audio is running; otherwise it is dropped. */
export function play(cue: Cue) {
  if (!on) return;
  // Never created here: outside a gesture a browser would hold it suspended.
  const c = ctx;
  if (!c || !master) return;
  if (c.state !== "running") {
    // Suspended or interrupted: try to wake it, and let this cue go.
    c.resume().catch(() => {});
    return;
  }
  const t = c.currentTime + 0.01;
  switch (cue) {
    case "light": // a light fitting coming on: a soft relay tick
      burst(c, t, 0.012, "highpass", 3800, 0.7, 0.22);
      tone(c, t, 120, 0.05, 0.08, "triangle");
      break;
    case "scan": {
      // The passport scanner's light passing over the page.
      const o = c.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(380, t);
      o.frequency.exponentialRampToValueAtTime(1100, t + 0.6);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.7);
      break;
    }
    case "whoosh": {
      // Following the light up: air rising through a filter, and settling.
      const src = c.createBufferSource();
      src.buffer = noise(c, 1.8);
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 0.8;
      f.frequency.setValueAtTime(260, t);
      f.frequency.exponentialRampToValueAtTime(2400, t + 0.9);
      f.frequency.exponentialRampToValueAtTime(700, t + 1.7);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.07, t + 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.75);
      src.connect(f).connect(g).connect(master);
      src.start(t);
      src.stop(t + 1.8);
      break;
    }
    case "chime": // a key card at the lock: two quick rising beeps
      tone(c, t, 1760, 0.09, 0.12);
      tone(c, t + 0.1, 2349, 0.16, 0.12);
      break;
    case "latch": // the lock's motor and the latch letting go
      burst(c, t, 0.06, "bandpass", 1800, 1.4, 0.18);
      burst(c, t + 0.07, 0.02, "highpass", 2600, 0.8, 0.4);
      tone(c, t + 0.07, 90, 0.08, 0.3, "triangle");
      break;
    case "ping": // a request arriving: a soft bell
      [
        [1318.5, 0.9, 0.09],
        [2637, 0.5, 0.03],
      ].forEach(([f, d, g]) => tone(c, t, f, d, g));
      break;
    case "clink": // porcelain on a tray
      [3520, 4870, 6210].forEach((f, i) => tone(c, t + i * 0.004, f, 0.25 - i * 0.05, 0.05 - i * 0.012));
      break;
    case "tick": // the night audit running: one dry tick
      burst(c, t, 0.01, "highpass", 4000, 0.7, 0.4);
      break;
    case "swell": {
      // Dawn: a low chord swelling in.
      [196, 293.66, 392].forEach((f) => {
        const o = c.createOscillator();
        o.type = "sine";
        o.frequency.value = f;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.045, t + 1.2);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
        o.connect(g).connect(master!);
        o.start(t);
        o.stop(t + 3.3);
      });
      break;
    }
    case "rise": {
      // Light turning into a screen: a swell of air, and a shimmer climbing through it.
      const src = c.createBufferSource();
      src.buffer = noise(c, 1.3);
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 1.1;
      f.frequency.setValueAtTime(700, t);
      f.frequency.exponentialRampToValueAtTime(5600, t + 1.1);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
      src.connect(f).connect(g).connect(master);
      src.start(t);
      src.stop(t + 1.3);
      [1318.5, 1975.5, 2637, 3951].forEach((fq, i) => {
        const at = t + 0.1 + i * 0.11;
        const o = c.createOscillator();
        o.type = "sine";
        o.frequency.setValueAtTime(fq * 0.93, at);
        o.frequency.exponentialRampToValueAtTime(fq, at + 0.45);
        const og = c.createGain();
        og.gain.setValueAtTime(0.0001, at);
        og.gain.exponentialRampToValueAtTime(0.03 - i * 0.005, at + 0.16);
        og.gain.exponentialRampToValueAtTime(0.0001, at + 1.05);
        o.connect(og).connect(master!);
        o.start(at);
        o.stop(at + 1.1);
      });
      break;
    }
  }
}
