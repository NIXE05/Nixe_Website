"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";

import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { TURNSTILE_SITE_KEY, createBooking, getSlots, type BookData } from "@/lib/booking";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, o: Record<string, unknown>) => string;
      reset: (id: string) => void;
      remove: (id: string) => void;
    };
  }
}

/* The booking widget: a day, a time in the guest's own zone, three fields and
   Cloudflare's check, then the invitation. The same protocol as Nixe OS's own
   booking page (nixe-os src/nixe/booking.jsx), in the Clavis plate's look. */

type Phase = "loading" | "pick" | "form" | "done" | "paused" | "closed" | "error";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Offered besides the visitor's own zone: Clavis sells to hotels in India first. */
const ZONES = ["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "America/New_York", "America/Toronto"];

const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (ms: number, tz: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
const addDays = (k: string, n: number) => {
  const [y, m, d] = k.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
};
const fmt = (ms: number, tz: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, { timeZone: tz, ...o }).format(ms);
const fmtDay = (k: string, o: Intl.DateTimeFormatOptions) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { timeZone: "UTC", ...o }).format(Date.UTC(y, m - 1, d, 12));
};
/** Only an https link from the server becomes a link. */
const safeHttps = (u?: string | null) => {
  try {
    const x = new URL(u ?? "");
    return x.protocol === "https:" ? x.href : null;
  } catch {
    return null;
  }
};

const SOLID: CSSProperties = { background: "var(--tone-fg)", color: "var(--tone-bg)", border: "1px solid var(--tone-fg)", minHeight: 48, paddingInline: 28 };
const QUIET: CSSProperties = { background: "transparent", color: "var(--tone-fg)", border: "1px solid var(--tone-line)", minHeight: 44, paddingInline: 14 };
const FIELD: CSSProperties = {
  width: "100%",
  minHeight: 48,
  padding: "12px 14px",
  fontSize: 16,
  border: "1px solid var(--tone-line)",
  background: "var(--tone-bg)",
  color: "var(--tone-fg)",
};
const muted: CSSProperties = { color: "var(--tone-fg-2)" };
const errorText: CSSProperties = { color: "#B42318" };

/** The widget mounts, and asks Nixe OS for times, only once the plate comes near the screen: most visits to /clavis
    never scroll that far, and each request reads the host's whole calendar. */
export function DemoBooking() {
  const root = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el || near) return;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        setNear(true);
        io.disconnect();
      }
    }, { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  return (
    <div ref={root}>
      {near ? (
        <Booking />
      ) : (
        <Card>
          <p className="m-0" style={muted}>
            Loading times…
          </p>
        </Card>
      )}
    </div>
  );
}

function Booking() {
  const [tz, setTz] = useState("UTC"); // the visitor's zone, read on mount (the server has none)
  const [phase, setPhase] = useState<Phase>(TURNSTILE_SITE_KEY ? "loading" : "closed");
  const [durations, setDurations] = useState<number[]>([]);
  const [duration, setDuration] = useState<number | undefined>();
  const [until, setUntil] = useState("");
  const [nextFrom, setNextFrom] = useState(""); // the first day not loaded yet
  const [byDay, setByDay] = useState<Record<string, number[]>>({});
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [more, setMore] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", note: "" });
  const [formErr, setFormErr] = useState("");
  const [sending, setSending] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [captchaErr, setCaptchaErr] = useState(false);
  const [booked, setBooked] = useState<BookData | null>(null);
  const gen = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  // 14 days from `from`; an answer that lands after the visitor changed zone or length is dropped
  const load = useCallback(async (from: string, zone: string, len: number | undefined, fresh: boolean) => {
    const g = fresh ? ++gen.current : gen.current;
    if (fresh) {
      setByDay({});
      setDay(null);
      setSlot(null);
      setPhase("loading");
    } else setMore(true);
    const r = await getSlots({ from, days: 14, tz: zone, ...(len ? { duration: len } : {}) });
    if (g !== gen.current) return;
    setMore(false);
    const d = r.data;
    if (r.status === 404) return setPhase("closed");
    if (r.status === 200 && d?.paused) {
      setMessage(d.message ?? "");
      return setPhase("paused");
    }
    if (r.status !== 200 || !d || !Array.isArray(d.slots)) {
      if (fresh) setPhase("error");
      else setNotice("Could not load more times. Try again.");
      return;
    }
    const add: Record<string, number[]> = {};
    for (const s of d.slots) {
      const ms = Date.parse(s);
      (add[dayKey(ms, zone)] ??= []).push(ms);
    }
    setByDay((prev) => (fresh ? add : { ...prev, ...add }));
    setDurations(d.durations ?? []);
    setDuration(d.duration);
    setUntil(d.until ?? "");
    setNextFrom(addDays(from, 14));
    if (fresh) {
      setDay(Object.keys(add).sort()[0] ?? null);
      setPhase("pick");
    }
  }, []);

  useEffect(() => {
    // Chrome still names India's zone Asia/Calcutta: one name keeps the list free of a duplicate
    const zone = (Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC").replace("Asia/Calcutta", "Asia/Kolkata");
    setTz(zone);
    if (TURNSTILE_SITE_KEY) load(dayKey(Date.now(), zone), zone, undefined, true);
  }, [load]);

  // Cloudflare's check lives while the form is on screen
  useEffect(() => {
    if (phase !== "form") return;
    nameRef.current?.focus();
    let dead = false;
    let id: string | null = null;
    const render = () => {
      if (dead || id != null || !window.turnstile || !box.current) return;
      id = widget.current = window.turnstile.render(box.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: "light",
        size: "flexible",
        callback: (t: string) => setToken(t),
        "expired-callback": () => setToken(null),
        "error-callback": () => setCaptchaErr(true),
      });
    };
    if (window.turnstile) render();
    else {
      let s = document.querySelector<HTMLScriptElement>("script[data-turnstile]");
      if (!s) {
        s = document.createElement("script");
        s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        s.async = true;
        s.dataset.turnstile = "1";
        document.head.appendChild(s);
      }
      s.addEventListener("load", render);
      s.addEventListener("error", () => setCaptchaErr(true));
    }
    return () => {
      dead = true;
      try {
        if (id != null) window.turnstile?.remove(id);
      } catch {
        /* the widget is already gone */
      }
      widget.current = null;
      setToken(null);
    };
  }, [phase]);

  useEffect(() => {
    if (phase === "done") doneRef.current?.focus();
  }, [phase]);

  const restart = (zone = tz, len = duration) => load(dayKey(Date.now(), zone), zone, len, true);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending || slot == null || !duration) return;
    const name = form.name.trim();
    const email = form.email.trim();
    if (!name || name.length > 100) return setFormErr("Enter your name (up to 100 characters).");
    if (!EMAIL.test(email) || email.length > 254) return setFormErr("Enter a valid email address.");
    if (form.note.length > 1000) return setFormErr("Keep the note under 1000 characters.");
    if (!token) return setFormErr(captchaErr ? "The check could not load. Reload the page, or send us a request below." : "Complete the check first.");
    setFormErr("");
    setSending(true);
    const r = await createBooking({ start: new Date(slot).toISOString(), duration, tz, name, email, note: form.note.trim(), turnstile_token: token });
    setSending(false);
    const d = r.data ?? {};
    if (r.status === 200 && d.paused) {
      setMessage(d.message ?? "");
      return setPhase("paused");
    }
    if (r.status === 200 && d.start) {
      setBooked(d);
      return setPhase("done");
    }
    if (r.status === 404) return setPhase("closed");
    setToken(null); // a Turnstile token works once
    try {
      if (widget.current) window.turnstile?.reset(widget.current);
    } catch {
      /* a fresh check renders on the next form */
    }
    if (r.status === 409) {
      setNotice(d.message ?? "Just taken, pick another time.");
      return restart();
    }
    setFormErr(d.message ?? (r.status === 0 ? "Could not reach us. Check your connection and try again." : "Could not book, try again."));
  }

  const days = Object.keys(byDay).sort();
  const zones = [...new Set([tz, ...ZONES])];
  const canMore = !!nextFrom && !!until && nextFrom <= until;

  if (phase === "closed" || phase === "paused" || phase === "error")
    return (
      <Card>
        <h2 className="display-m m-0">{phase === "error" ? "Could not load the times." : phase === "paused" ? "Booking is paused for now." : "Online booking isn't open yet."}</h2>
        <p className="mt-4 max-w-[56ch] leading-relaxed" style={muted}>
          {phase === "paused" && message ? `${message}. ` : ""}
          Send us a request and we&apos;ll find a time with you.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <ClavisWaitlistButton>Request a demo</ClavisWaitlistButton>
          {phase === "error" && (
            <button type="button" className="mono-label" style={QUIET} onClick={() => restart()}>
              Try again
            </button>
          )}
        </div>
      </Card>
    );

  if (phase === "done" && booked?.start) {
    const at = Date.parse(booked.start);
    const meet = safeHttps(booked.meet_url);
    return (
      <Card>
        <p className="mono-label m-0" style={{ color: "var(--tone-fg-3)" }}>
          CLAVIS · DEMO BOOKED
        </p>
        <h2 ref={doneRef} tabIndex={-1} className="display-m mb-0 mt-3 outline-none">
          You&apos;re booked.
        </h2>
        <p className="mt-4 text-lg">
          {fmt(at, tz, { weekday: "long", month: "long", day: "numeric" })} at {fmt(at, tz, { hour: "numeric", minute: "2-digit" })}{" "}
          <span style={muted}>({tz.replace(/_/g, " ")})</span>
        </p>
        <p className="mt-2 max-w-[56ch] leading-relaxed" style={muted}>
          An invitation from {booked.host_email ?? "us"} is on its way to your inbox{meet ? ", with the Google Meet link" : ""}.
        </p>
        {meet && (
          <a href={meet} target="_blank" rel="noopener noreferrer" className="mono-label mt-6 inline-flex items-center no-underline" style={SOLID}>
            Open the Meet link
          </a>
        )}
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <label className="flex flex-col gap-2">
          <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
            Times shown in
          </span>
          <select
            value={tz}
            onChange={(e) => {
              setTz(e.target.value);
              setNotice("");
              restart(e.target.value);
            }}
            style={{ ...FIELD, width: "auto", minWidth: 220 }}
          >
            {zones.map((z) => (
              <option key={z} value={z}>
                {z.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </label>
        {durations.length > 1 && (
          <div role="group" aria-label="Length" className="flex flex-wrap gap-2">
            {durations.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={n === duration}
                className="mono-label"
                style={n === duration ? { ...SOLID, minHeight: 44, paddingInline: 14 } : QUIET}
                onClick={() => {
                  setDuration(n);
                  restart(tz, n);
                }}
              >
                {n} min
              </button>
            ))}
          </div>
        )}
      </div>

      <p aria-live="polite" className="m-0 mt-4" style={errorText}>
        {notice}
      </p>

      {phase === "loading" && (
        <p role="status" className="mt-6" style={muted}>
          Loading times…
        </p>
      )}

      {phase === "pick" && (
        <div className="mt-6">
          {days.length === 0 ? (
            <p style={muted}>No open times in these two weeks.</p>
          ) : (
            <>
              <div role="group" aria-label="Day" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
                {days.map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={k === day}
                    onClick={() => setDay(k)}
                    className="flex shrink-0 flex-col items-center justify-center"
                    style={{ ...(k === day ? SOLID : QUIET), minWidth: 76, minHeight: 72, paddingInline: 10 }}
                  >
                    <span className="mono-label" style={{ color: "inherit" }}>
                      {fmtDay(k, { weekday: "short" })}
                    </span>
                    <span style={{ fontSize: 20, fontWeight: 700 }}>{fmtDay(k, { day: "numeric" })}</span>
                    <span className="text-xs" style={{ color: "inherit", opacity: 0.75 }}>
                      {fmtDay(k, { month: "short" })}
                    </span>
                  </button>
                ))}
              </div>
              {day && (
                <div role="group" aria-label={`Times on ${fmtDay(day, { weekday: "long", month: "long", day: "numeric" })}`} className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                  {(byDay[day] ?? []).map((ms) => (
                    <button
                      key={ms}
                      type="button"
                      style={{ ...QUIET, fontSize: 16, whiteSpace: "nowrap" }}
                      onClick={() => {
                        setSlot(ms);
                        setNotice("");
                        setFormErr("");
                        setPhase("form");
                      }}
                    >
                      {fmt(ms, tz, { hour: "numeric", minute: "2-digit" })}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {canMore && (
            <button type="button" className="mono-label mt-5" style={QUIET} disabled={more} onClick={() => load(nextFrom, tz, duration, false)}>
              {more ? "Loading…" : "Later dates →"}
            </button>
          )}
        </div>
      )}

      {phase === "form" && slot != null && (
        <form onSubmit={submit} noValidate className="mt-6 flex max-w-[560px] flex-col gap-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="m-0 text-lg font-semibold">
              {fmt(slot, tz, { weekday: "long", month: "long", day: "numeric" })} · {fmt(slot, tz, { hour: "numeric", minute: "2-digit" })}
              <span className="font-normal" style={muted}>
                {" "}
                · {duration} min
              </span>
            </p>
            <button type="button" className="mono-label underline-offset-4 hover:underline" style={{ color: "var(--tone-fg-3)" }} onClick={() => setPhase("pick")}>
              Change time
            </button>
          </div>
          <label className="flex flex-col gap-2">
            <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
              Your name
            </span>
            <input ref={nameRef} required maxLength={100} autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={FIELD} />
          </label>
          <label className="flex flex-col gap-2">
            <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
              Work email
            </span>
            <input required type="email" maxLength={254} autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={FIELD} />
          </label>
          <label className="flex flex-col gap-2">
            <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
              Your hotel, and what you&apos;d like to see (optional)
            </span>
            <textarea rows={3} maxLength={1000} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} style={{ ...FIELD, resize: "vertical" }} />
          </label>
          <div ref={box} style={{ minHeight: 65 }} />
          {captchaErr && (
            <p role="alert" className="m-0" style={errorText}>
              The check could not load. Check your connection and reload the page, or send us a request below.
            </p>
          )}
          {formErr && (
            <p role="alert" className="m-0" style={errorText}>
              {formErr}
            </p>
          )}
          <div>
            <button type="submit" disabled={sending} className="mono-label" style={{ ...SOLID, opacity: sending ? 0.6 : 1 }}>
              {sending ? "Booking…" : "Book the demo"}
            </button>
          </div>
        </form>
      )}
    </Card>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <div className="p-5 md:p-8" style={{ background: "var(--tone-raise)", border: "1px solid var(--tone-line)" }}>
      {children}
    </div>
  );
}
