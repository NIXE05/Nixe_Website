"use client";

import { useEffect, useState } from "react";

/**
 * The night desk's sounds, synthesised with Web Audio (no files to load): the
 * lamp's switch, the desk bell, paper, keys on their hooks, a stamp, the ID
 * reader, and the shimmer of ink turning into light. Off by default (the owner's call, 2026-10-19); the visitor turns
 * them on with the speaker toggle, which is also the user gesture the
 * browser needs before audio can start. The choice is remembered per browser.
 */

export type Cue = "click" | "ding" | "paper" | "keys" | "stamp" | "scan" | "tick" | "rise";

const KEY = "clavis-sound";
const EVENT = "clavis:sound";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let on = false;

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
  if (next) void audio()?.resume();
  window.dispatchEvent(new CustomEvent(EVENT, { detail: next }));
}

/** The toggle's state, in step across every toggle on the page. */
export function useSound(): [boolean, () => void] {
  const [state, setState] = useState(false);
  useEffect(() => {
    on = readPref();
    setState(on);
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

/** Play a cue, if sound is on. */
export function play(cue: Cue) {
  if (!on) return;
  const c = audio();
  if (!c || !master) return;
  if (c.state === "suspended") void c.resume();
  const t = c.currentTime + 0.01;
  switch (cue) {
    case "click": // a lamp's pull switch: a hard tick and a small body thump
      burst(c, t, 0.018, "highpass", 2400, 0.7, 0.9);
      tone(c, t, 95, 0.06, 0.35, "triangle");
      burst(c, t + 0.07, 0.014, "highpass", 3000, 0.7, 0.35);
      break;
    case "ding": // a desk bell: inharmonic partials, long ring
      [
        [2093, 2.4, 0.32],
        [2637, 1.6, 0.12],
        [4186, 1.1, 0.09],
        [5274, 0.7, 0.05],
        [6826, 0.45, 0.035],
      ].forEach(([f, d, g]) => tone(c, t, f * (1 + (Math.random() - 0.5) * 0.002), d, g));
      burst(c, t, 0.02, "highpass", 5000, 0.8, 0.2);
      break;
    case "paper":
      burst(c, t, 0.28, "bandpass", 3200, 0.6, 0.25);
      burst(c, t + 0.1, 0.2, "bandpass", 4800, 0.8, 0.12);
      break;
    case "keys": // brass on brass, a few times
      for (let i = 0; i < 6; i++) tone(c, t + i * 0.055 + Math.random() * 0.03, 3600 + Math.random() * 2600, 0.12, 0.07, "triangle");
      break;
    case "stamp":
      tone(c, t, 70, 0.14, 0.6, "sine");
      burst(c, t, 0.05, "lowpass", 900, 0.7, 0.55);
      break;
    case "scan": {
      const o = c.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(380, t);
      o.frequency.exponentialRampToValueAtTime(1100, t + 0.7);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.06, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.8);
      break;
    }
    case "tick":
      burst(c, t, 0.01, "highpass", 4000, 0.7, 0.4);
      break;
    case "rise": {
      // Ink turning into light: a swell of air, and a shimmer climbing through it.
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
