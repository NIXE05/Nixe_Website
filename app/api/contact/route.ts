import { Resend } from "resend";

import { INTENT_VALUES, intentLabel } from "@/lib/intents";

/**
 * The contact form's only backend. One POST, one email, nothing stored.
 *
 * The key comes from the Vercel Marketplace Resend integration (or a pasted
 * RESEND_API_KEY). Without it the route answers 503 and the form falls back to
 * showing the direct address, rather than pretending the message went anywhere,
 * which is what the old console.log stub did.
 */

const TO = process.env.CONTACT_TO ?? "nixe.cxt@gmail.com";
const FROM = process.env.CONTACT_FROM ?? "NIXE Website <onboarding@resend.dev>";

const LIMITS = { name: 120, email: 254, company: 160, message: 4000 } as const;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Per-instance throttle. Fluid Compute reuses instances, so this holds for a
 *  warm function; it is a speed bump for scripts, not a security boundary. */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function throttled(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

type Body = {
  name?: unknown;
  email?: unknown;
  company?: unknown;
  intent?: unknown;
  message?: unknown;
  website?: unknown; // honeypot: humans never see it, bots fill it
};

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ ok: false, error: "Malformed request." }, { status: 400 });
  }

  // Honeypot filled → accept silently so the bot learns nothing.
  if (str(body.website, 10)) return Response.json({ ok: true });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (throttled(ip)) {
    return Response.json(
      { ok: false, error: "Too many messages in a short time. Please try again later." },
      { status: 429 },
    );
  }

  const name = str(body.name, LIMITS.name);
  const email = str(body.email, LIMITS.email);
  const company = str(body.company, LIMITS.company);
  const intent = str(body.intent, 40);
  const message = str(body.message, LIMITS.message);

  if (!name || !EMAIL.test(email) || !message) {
    return Response.json({ ok: false, error: "Name, a valid email and a message are required." }, { status: 400 });
  }
  if (!INTENT_VALUES.includes(intent as (typeof INTENT_VALUES)[number])) {
    return Response.json({ ok: false, error: "Please choose what the message is about." }, { status: 400 });
  }

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    return Response.json(
      { ok: false, error: "Email is not configured on this deployment yet." },
      { status: 503 },
    );
  }

  const label = intentLabel(intent);
  const text = [
    `From:     ${name} <${email}>`,
    company ? `Company:  ${company}` : null,
    `About:    ${label}`,
    ``,
    message,
  ]
    .filter((l) => l !== null)
    .join("\n");

  const resend = new Resend(key);
  const { error } = await resend.emails.send({
    from: FROM,
    to: [TO],
    replyTo: email,
    subject: `[NIXE] ${label} · ${name}`,
    text,
  });

  if (error) {
    console.error("contact: resend rejected the message", error);
    return Response.json({ ok: false, error: "The message could not be sent." }, { status: 502 });
  }

  return Response.json({ ok: true });
}
