"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";

import { lockScroll, scrollToY } from "@/lib/scroll";

// Shared NIXE FormSpark endpoint — submissions are distinguished by the
// `source` field ("clavis.waitlist" vs "courtsy.waitlist").
const FORMSPARK_URL = "https://submit-form.com/DlW1lIZCW";

/** Out-quint, the site's curve for anything that moves. */
const EASE = [0.22, 1, 0.36, 1] as const;

interface ClavisWaitlistButtonProps {
  children?: ReactNode;
  /** "md" (default) = section CTA. "sm" = nav-pill size. */
  size?: "sm" | "md";
  /**
   * What the visitor is asking for: "demo" (the page's main ask, the default)
   * or "pilot" (the closing offer). Same form; the dialog's words and the
   * submission's `source` follow it, so the two land labelled.
   */
  intent?: Intent;
  /**
   * "tone" (default) reads the enclosing plate, like the site's solid Button:
   * ink on paper, pale on the dark plates. "dark" / "light" force the theme's
   * own ink or pale, whatever plate the button sits on. "outline" is the
   * quieter second ask beside a solid one.
   */
  variant?: "tone" | "dark" | "light" | "outline";
  className?: string;
  style?: CSSProperties;
  /** Where to go instead of opening the dialog: "#book" scrolls to the Book a demo plate, which offers this dialog as its fallback; a path opens that page. */
  href?: string;
}

/* The theme's primitives (app/globals.css --th-*), never the legacy warm
   nixe-* colours: on /clavis "dark" is Clavis's ink on its paper and
   "light" its night pale on its night, exactly what "tone" gives on a light
   plate and on a night plate. */
const SKINS: Record<NonNullable<ClavisWaitlistButtonProps["variant"]>, CSSProperties> = {
  tone: { background: "var(--tone-fg)", color: "var(--tone-bg)", border: "1px solid var(--tone-fg)" },
  dark: {
    background: "var(--th-fg)",
    color: "var(--th-paper)",
    border: "1px solid var(--th-fg)",
  },
  light: {
    background: "var(--th-night-fg)",
    color: "var(--th-night)",
    border: "1px solid var(--th-night-fg)",
  },
  outline: { background: "transparent", color: "var(--tone-fg)", border: "1px solid var(--tone-fg-3)" },
};

type Intent = "demo" | "pilot";

/** The dialog's words for each ask. Nothing here promises a price or a migration (app/clavis/_components/content.ts). */
const COPY: Record<Intent, { button: string; kicker: string; title: string; body: string; submit: string; consent: string; done: string; source: string }> = {
  demo: {
    button: "Book a Demo",
    kicker: "CLAVIS · DEMO",
    title: "See it run a hotel.",
    body: "We'll walk you through Clavis on a working hotel, from the front desk to the accounts, and answer your questions. Tell us where to reach you.",
    submit: "Book a Demo",
    consent: "By booking a demo you agree to be contacted about Clavis. See our",
    done: "to find a time for your Clavis demo.",
    source: "clavis.demo",
  },
  pilot: {
    button: "Join the Pilot",
    kicker: "CLAVIS · EARLY ACCESS",
    title: "Run your first pilot.",
    body: "We're onboarding a small set of hotels before launch. Tell us where you run, and we'll reach out to set up your early-access pilot.",
    submit: "Request Access",
    consent: "By requesting access you agree to be contacted about the Clavis pilot. See our",
    done: "to set up your Clavis early-access pilot.",
    source: "clavis.waitlist",
  },
};

/**
 * Filled "Book a Demo" (or "Join the Pilot") button that opens an accessible
 * modal with a name + work email + hotel form. Submits to FormSpark via fetch so the user
 * stays on the page; success state is shown inline. Mirrors WaitlistButton but
 * is tuned for Clavis's B2B / pre-launch early-access motion.
 *
 * Styled on the plate system: the button is the site's solid button (tone
 * aware, square, 48px), and the dialog is a paper sheet with the Contact
 * form's boxed fields.
 */
export function ClavisWaitlistButton({
  children,
  size = "md",
  intent = "demo",
  variant = "tone",
  className,
  style,
  href,
}: ClavisWaitlistButtonProps) {
  const [open, setOpen] = useState(false);
  // Stable, because the dialog's setup effect depends on it: a fresh closure
  // per render re-ran that effect whenever the PARENT re-rendered while the
  // dialog was open, bouncing focus out of the dialog and the scroll lock off.
  const close = useCallback(() => setOpen(false), []);
  // Portal only after mount so createPortal never runs during SSR (no document).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const sizeStyle: CSSProperties =
    size === "sm" ? { height: 36, paddingInline: 16 } : { height: 48, paddingInline: 28 };

  const look: CSSProperties = {
    ...sizeStyle,
    ...SKINS[variant],
    // The site's focus ring is currentColor, which on a solid button is
    // the ground it sits on: ring it in the plate's foreground instead.
    // (X-ray's own ring is !important and still wins.)
    outlineColor: "var(--tone-fg)",
    transition: "transform 0.32s var(--ease-out), opacity 0.3s",
    ...style,
  };
  const lift = (e: { currentTarget: HTMLElement }) => {
    e.currentTarget.style.transform = "translateY(-2px)";
    e.currentTarget.style.opacity = "0.86";
  };
  const settle = (e: { currentTarget: HTMLElement }) => {
    e.currentTarget.style.transform = "translateY(0)";
    e.currentTarget.style.opacity = "1";
  };
  const label = (
    <span className="mono-label" style={{ color: "inherit" }}>
      {children ?? COPY[intent].button}
    </span>
  );

  // "#book": glide to the plate on this page (lenis when it runs, lib/scroll.ts) instead of a native jump
  if (href?.startsWith("#"))
    return (
      <a
        href={href}
        className={`relative inline-flex items-center justify-center no-underline ${className ?? ""}`}
        style={look}
        onMouseEnter={lift}
        onMouseLeave={settle}
        onClick={(e) => {
          const target = document.getElementById(href.slice(1));
          if (!target) return;
          e.preventDefault();
          scrollToY(target.getBoundingClientRect().top + window.scrollY);
          history.replaceState(null, "", href);
        }}
      >
        {label}
      </a>
    );

  if (href)
    return (
      <Link href={href} className={`relative inline-flex items-center justify-center no-underline ${className ?? ""}`} style={look} onMouseEnter={lift} onMouseLeave={settle}>
        {label}
      </Link>
    );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`relative inline-flex items-center justify-center ${className ?? ""}`}
        style={look}
        onMouseEnter={lift}
        onMouseLeave={settle}
      >
        {label}
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && <EarlyAccessModal intent={intent} onClose={close} />}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}

// ─── Modal ───────────────────────────────────────────────────────────────────
function EarlyAccessModal({ intent, onClose }: { intent: Intent; onClose: () => void }) {
  const copy = COPY[intent];
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [hotel, setHotel] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const firstInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    // lockScroll, not body overflow: the smooth scroller has to be told too, or
    // the wheel keeps driving the page behind the dialog.
    lockScroll(true);

    const t = setTimeout(() => firstInputRef.current?.focus(), 50);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      // Trap Tab within the dialog — aria-modal promises the background is inert.
      if (e.key === "Tab") {
        const root = dialogRef.current;
        if (!root) return;
        const focusables = Array.from(
          root.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (active === first || !root.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !root.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      clearTimeout(t);
      lockScroll(false);
      window.removeEventListener("keydown", onKey);
      previouslyFocused.current?.focus?.();
    };
  }, [onClose]);

  // When the form succeeds it unmounts (with the focused submit button), so pull
  // focus back into the dialog rather than dropping it to <body>.
  useEffect(() => {
    if (status === "success") closeBtnRef.current?.focus();
  }, [status]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "loading") return;

    // Client-side validation — the form is noValidate, and FormSpark accepts
    // arbitrary payloads, so guard against empty / malformed submissions here.
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
    if (!trimmedName || !emailOk) {
      setStatus("error");
      setErrorMsg(!trimmedName ? "Please enter your name." : "Please enter a valid work email.");
      (trimmedName ? emailInputRef : firstInputRef).current?.focus();
      return;
    }

    setStatus("loading");
    setErrorMsg("");

    try {
      const params = new URLSearchParams();
      params.append("name", trimmedName);
      params.append("email", trimmedEmail);
      params.append("hotel", hotel.trim());
      params.append("source", copy.source);

      const res = await fetch(FORMSPARK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: params.toString(),
      });

      const text = await res.text();
      let parsed: { success?: boolean; message?: string } | null = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        /* non-JSON body */
      }

      if (!res.ok || parsed?.success === false) {
        const msg =
          parsed?.message ||
          (text && text.length < 240 ? text : `Submission failed (HTTP ${res.status}).`);
        throw new Error(msg);
      }

      setStatus("success");
    } catch (err) {
      console.error("[ClavisWaitlistButton] submission failed:", err);
      setStatus("error");
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Something went wrong. Try again, or email nixe.cxt@gmail.com."
      );
    }
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="clavis-access-title"
      className="fixed inset-0 z-[10000] flex items-center justify-center p-5"
      style={{
        background: "color-mix(in srgb, var(--th-night) 62%, transparent)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={onClose}
    >
      {/* Portalled to <body>, outside every plate, so it brings its own tone
          variables: `plate-paper` publishes them without the section styles. */}
      <motion.div
        ref={dialogRef}
        className="plate-paper relative w-full max-w-[480px]"
        style={{
          background: "var(--tone-bg)",
          color: "var(--tone-fg)",
          border: "1px solid var(--tone-line)",
          padding: "44px 36px 36px",
          boxShadow: "0 32px 80px color-mix(in srgb, var(--shadow-tint) 35%, transparent)",
        }}
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.4, ease: EASE }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={closeBtnRef}
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute top-3 right-3 size-10 flex items-center justify-center transition-colors"
          style={{ color: "var(--tone-fg-3)" }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = "var(--tone-fill)";
            e.currentTarget.style.color = "var(--tone-fg)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "transparent";
            e.currentTarget.style.color = "var(--tone-fg-3)";
          }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
            <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" />
          </svg>
        </button>

        {status === "success" ? (
          <SuccessState email={email} done={copy.done} onClose={onClose} />
        ) : (
          <>
            <div className="mono-label mb-4" style={{ color: "var(--tone-fg-3)" }}>
              {copy.kicker}
            </div>
            <h2
              id="clavis-access-title"
              className="mb-3 uppercase"
              style={{
                fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                fontSize: "clamp(1.85rem, 3vw, 2.4rem)",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                lineHeight: 0.98,
                color: "var(--tone-fg)",
              }}
            >
              {copy.title}
            </h2>
            <p
              className="mb-8"
              style={{
                fontSize: "0.98rem",
                lineHeight: 1.6,
                color: "var(--tone-fg-2)",
              }}
            >
              {copy.body}
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
              <Field
                id="clavis-name"
                ref={firstInputRef}
                label="NAME"
                type="text"
                value={name}
                onChange={setName}
                required
                disabled={status === "loading"}
                autoComplete="name"
              />
              <Field
                id="clavis-email"
                ref={emailInputRef}
                label="WORK EMAIL"
                type="email"
                value={email}
                onChange={setEmail}
                required
                disabled={status === "loading"}
                autoComplete="email"
              />
              <Field
                id="clavis-hotel"
                label="HOTEL / PROPERTY"
                type="text"
                value={hotel}
                onChange={setHotel}
                disabled={status === "loading"}
                autoComplete="organization"
              />

              <button
                type="submit"
                disabled={status === "loading"}
                className="mt-3 inline-flex h-[48px] items-center justify-center px-7"
                style={{
                  background: "var(--tone-fg)",
                  color: "var(--tone-bg)",
                  border: "1px solid var(--tone-fg)",
                  outlineColor: "var(--tone-fg)",
                  opacity: status === "loading" ? 0.6 : 1,
                  cursor: status === "loading" ? "wait" : undefined,
                  transition: "opacity 0.3s",
                }}
              >
                <span className="mono-label" style={{ color: "inherit" }}>
                  {status === "loading" ? "Sending…" : copy.submit}
                </span>
              </button>

              {status === "error" && (
                // Marked the way Clavis marks what needs you: an accent
                // beat beside the words, the words in the plate's ink.
                <p
                  role="alert"
                  className="mono-label flex items-start gap-2.5"
                  style={{
                    color: "var(--tone-fg)",
                    lineHeight: 1.5,
                    textTransform: "none",
                    letterSpacing: "0.02em",
                  }}
                >
                  <span
                    aria-hidden
                    className="mt-[0.45em] size-[6px] shrink-0 rounded-full"
                    style={{ background: "var(--th-accent)" }}
                  />
                  {errorMsg}
                </p>
              )}

              <p className="text-xs leading-relaxed mt-1" style={{ color: "var(--tone-fg-3)" }}>
                {copy.consent}{" "}
                <a
                  href="/clavis/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2"
                  style={{ color: "var(--tone-fg-2)" }}
                >
                  privacy policy
                </a>
                .
              </p>
            </form>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}

// ─── Field primitive ─────────────────────────────────────────────────────────
const Field = ({
  ref,
  id,
  label,
  type,
  value,
  onChange,
  required,
  disabled,
  autoComplete,
}: {
  ref?: React.Ref<HTMLInputElement>;
  id: string;
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  disabled?: boolean;
  autoComplete?: string;
}) => (
  <div className="flex flex-col gap-2">
    <label htmlFor={id} className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
      {label}
    </label>
    <input
      ref={ref}
      id={id}
      type={type}
      value={value}
      required={required}
      disabled={disabled}
      autoComplete={autoComplete}
      onChange={(e) => onChange(e.target.value)}
      className="px-4 py-3.5 outline-none transition-colors duration-300"
      style={{
        background: "transparent",
        border: "1px solid var(--tone-line)",
        color: "var(--tone-fg)",
        fontSize: "1rem",
        fontFamily: "var(--font-jakarta), system-ui, sans-serif",
      }}
      onFocus={(e) => {
        e.currentTarget.style.borderColor = "var(--tone-fg)";
      }}
      onBlur={(e) => {
        e.currentTarget.style.borderColor = "var(--tone-line)";
      }}
    />
  </div>
);

// ─── Success state ───────────────────────────────────────────────────────────
function SuccessState({ email, done, onClose }: { email: string; done: string; onClose: () => void }) {
  return (
    <div className="text-center pt-2">
      <div
        className="mx-auto mb-6 size-12 flex items-center justify-center rounded-full"
        style={{ border: "1px solid var(--tone-line)" }}
      >
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
          <path
            d="M5 11L9 15L17 7"
            stroke="var(--tone-fg)"
            strokeWidth="1.8"
            strokeLinecap="square"
          />
        </svg>
      </div>

      <div className="mono-label mb-3" style={{ color: "var(--tone-fg-3)" }}>
        REQUEST RECEIVED
      </div>
      <h2
        className="mb-4 uppercase"
        style={{
          fontFamily: "var(--font-jakarta), system-ui, sans-serif",
          fontSize: "clamp(1.85rem, 3vw, 2.4rem)",
          fontWeight: 800,
          letterSpacing: "-0.03em",
          lineHeight: 0.98,
          color: "var(--tone-fg)",
        }}
      >
        We&apos;ll be in touch.
      </h2>
      <p
        className="mb-8"
        style={{
          fontSize: "0.98rem",
          lineHeight: 1.6,
          color: "var(--tone-fg-2)",
        }}
      >
        We&apos;ll reach out to{" "}
        <strong style={{ color: "var(--tone-fg)" }}>{email}</strong> {done}
      </p>
      <button
        type="button"
        onClick={onClose}
        className="inline-flex h-[44px] items-center justify-center px-6"
        style={{
          border: "1px solid var(--tone-line)",
          color: "var(--tone-fg)",
          transition: "border-color 0.3s, background-color 0.3s",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.borderColor = "var(--tone-fg)";
          e.currentTarget.style.backgroundColor = "var(--tone-fill)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.borderColor = "var(--tone-line)";
          e.currentTarget.style.backgroundColor = "transparent";
        }}
      >
        <span className="mono-label" style={{ color: "var(--tone-fg)" }}>
          Close
        </span>
      </button>
    </div>
  );
}
