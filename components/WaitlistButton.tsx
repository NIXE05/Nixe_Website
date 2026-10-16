"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { lockScroll } from "@/lib/scroll";

const FORMSPARK_URL = "https://submit-form.com/DlW1lIZCW";

const EASE = [0.22, 1, 0.36, 1] as const;

interface WaitlistButtonProps {
  children?: ReactNode;
  /** "md" (default) = section CTA. "sm" = nav-pill size. */
  size?: "sm" | "md";
  /**
   * "tone" = reads the enclosing plate's --tone-* variables, so it is the
   * page's ink on light plates and the night's pale on dark ones, with no
   * overrides (the same rule as Button).
   * "light" (default) = the night's pale with the page's ink on it, for dark
   * grounds outside a plate. "dark" = the page's ink with its paper on it.
   * Both come from the theme (--th-*), so every product's page draws them in
   * its own palette.
   */
  variant?: "tone" | "dark" | "light";
  className?: string;
  style?: React.CSSProperties;
}

const SKINS = {
  tone: { bg: "var(--tone-fg, var(--th-fg))", fg: "var(--tone-bg, var(--th-paper))" },
  dark: { bg: "var(--th-fg)", fg: "var(--th-paper)" },
  light: { bg: "var(--th-night-fg)", fg: "var(--th-fg)" },
} as const;

/**
 * Filled "Join the Waitlist" button that opens an accessible modal with a
 * name + email form. Submits to FormSpark via fetch (URL-encoded) so the user
 * stays on the page; success state is shown inline.
 *
 * The modal is portalled to <body>: a trigger can sit inside a transformed
 * ancestor (the product nav hides by transform, reveals animate by transform),
 * and a transformed ancestor would turn the overlay's `position: fixed` into
 * "fixed to that ancestor".
 */
export function WaitlistButton({
  children = "Join the Waitlist",
  size = "md",
  variant = "light",
  className,
  style,
}: WaitlistButtonProps) {
  const [open, setOpen] = useState(false);
  // <body> does not exist during SSR; render the portal only after mount so
  // the server and first client trees match.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const sizeCls = size === "sm" ? "h-[36px] px-4" : "h-[48px] px-7";
  const { bg, fg } = SKINS[variant];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={`relative inline-flex ${sizeCls} items-center justify-center ${className ?? ""}`}
        style={{
          background: bg,
          color: fg,
          border: `1px solid ${bg}`,
          transition: "transform 0.32s var(--ease-out), opacity 0.3s",
          ...style,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.transform = "translateY(-2px)";
          e.currentTarget.style.opacity = "0.86";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.transform = "translateY(0)";
          e.currentTarget.style.opacity = "1";
        }}
      >
        <span className="mono-label whitespace-nowrap" style={{ color: "inherit" }}>
          {children}
        </span>
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && <WaitlistModal onClose={() => setOpen(false)} />}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}

// ─── Modal ───────────────────────────────────────────────────────────────────
function WaitlistModal({ onClose }: { onClose: () => void }) {
  const [name, setName]       = useState("");
  const [email, setEmail]     = useState("");
  const [status, setStatus]   = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");

  const firstInputRef = useRef<HTMLInputElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  // Lock the page (and lenis, when it is driving), focus first input, restore
  // on close, ESC handler
  useEffect(() => {
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    lockScroll(true);

    const t = setTimeout(() => firstInputRef.current?.focus(), 50);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      clearTimeout(t);
      lockScroll(false);
      window.removeEventListener("keydown", onKey);
      previouslyFocused.current?.focus?.();
    };
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "loading") return;
    setStatus("loading");
    setErrorMsg("");

    try {
      // Use URL-encoded form data — FormSpark's standard HTML-form path.
      // (Multipart/FormData is silently dropped by their parser — submissions
      // return formspark-status: empty and never appear in the dashboard.)
      // x-www-form-urlencoded is a CORS "simple request" so no preflight.
      const params = new URLSearchParams();
      params.append("name", name);
      params.append("email", email);
      params.append("source", "courtsy.waitlist");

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
      // Surface to console so the actual server error is visible during debugging
      console.error("[WaitlistButton] submission failed:", err);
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
      aria-labelledby="waitlist-title"
      className="fixed inset-0 z-[9500] flex items-center justify-center overflow-y-auto p-5"
      style={{
        // The theme's own dark, so the page falls back into its night.
        background: "color-mix(in srgb, var(--th-ink) 62%, transparent)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={onClose}
    >
      {/* `plate-paper` for the tone variables only: the sheet reads as paper
          whatever plate the trigger sat on. */}
      <motion.div
        className="plate-paper relative w-full max-w-[480px]"
        style={{
          background: "var(--tone-bg)",
          color: "var(--tone-fg)",
          padding: "0 32px 32px",
          boxShadow: "0 32px 80px color-mix(in srgb, var(--shadow-tint) 35%, transparent), 0 0 0 1px var(--tone-line)",
        }}
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.4, ease: EASE }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title rail, as on a drawing sheet */}
        <div
          className="flex items-center justify-between"
          style={{ height: 56, borderBottom: "1px solid var(--tone-line)", marginBottom: 32 }}
        >
          <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
            COURTSY · WAITLIST
          </span>
          {/* Close button */}
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-mr-2 flex size-9 items-center justify-center transition-colors duration-200"
            style={{ color: "var(--tone-fg-3)" }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = "var(--tone-fg)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = "var(--tone-fg-3)";
            }}
          >
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
              <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="1.4" />
            </svg>
          </button>
        </div>

        {status === "success" ? (
          <SuccessState email={email} onClose={onClose} />
        ) : (
          <>
            <h2
              id="waitlist-title"
              className="mb-3"
              style={{
                fontFamily: "var(--font-jakarta), system-ui, sans-serif",
                fontSize: "clamp(1.85rem, 3vw, 2.4rem)",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                lineHeight: 1.02,
                color: "var(--tone-fg)",
              }}
            >
              Get on the list.
            </h2>
            <p
              className="mb-8"
              style={{
                fontSize: "0.98rem",
                lineHeight: 1.6,
                color: "var(--tone-fg-2)",
              }}
            >
              We&apos;ll email you the moment Courtsy drops on the App Store. No spam,
              no marketing junk, just one launch ping.
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
              <Field
                id="waitlist-name"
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
                id="waitlist-email"
                label="EMAIL"
                type="email"
                value={email}
                onChange={setEmail}
                required
                disabled={status === "loading"}
                autoComplete="email"
              />

              <button
                type="submit"
                disabled={status === "loading"}
                className="mt-2 inline-flex h-[48px] items-center justify-center px-7"
                style={{
                  background: "var(--tone-fg)",
                  color: "var(--tone-bg)",
                  opacity: status === "loading" ? 0.6 : 1,
                  cursor: status === "loading" ? "wait" : undefined,
                  transition: "opacity 0.3s",
                }}
              >
                <span className="mono-label" style={{ color: "inherit" }}>
                  {status === "loading" ? "Sending…" : "Join the Waitlist"}
                </span>
              </button>

              {status === "error" && (
                <p
                  role="alert"
                  className="flex gap-3 text-sm leading-relaxed"
                  style={{ color: "var(--tone-fg)" }}
                >
                  <span
                    aria-hidden
                    className="mt-[0.7em] block h-px w-4 shrink-0"
                    style={{ background: "var(--tone-fg)" }}
                  />
                  <span>{errorMsg}</span>
                </p>
              )}

              <p
                className="mt-1 text-xs leading-relaxed"
                style={{ color: "var(--tone-fg-3)" }}
              >
                By joining you agree to be emailed about Courtsy&apos;s launch. See our{" "}
                <a
                  href="/courtsy/privacy"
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
function SuccessState({ email, onClose }: { email: string; onClose: () => void }) {
  return (
    <div className="pt-1">
      {/* The tick is drawn, not dropped in */}
      <div
        className="mb-7 flex size-12 items-center justify-center"
        style={{ border: "1px solid var(--tone-line)" }}
      >
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
          <motion.path
            d="M5 11.5L9 15.5L17 6.5"
            stroke="var(--tone-fg)"
            strokeWidth="1.8"
            strokeLinecap="square"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.6, delay: 0.15, ease: EASE }}
          />
        </svg>
      </div>

      <div className="mono-label mb-3" style={{ color: "var(--tone-fg-3)" }}>
        YOU&apos;RE IN
      </div>
      <h2
        id="waitlist-title"
        className="mb-4"
        style={{
          fontFamily: "var(--font-jakarta), system-ui, sans-serif",
          fontSize: "clamp(1.85rem, 3vw, 2.4rem)",
          fontWeight: 800,
          letterSpacing: "-0.03em",
          lineHeight: 1.02,
          color: "var(--tone-fg)",
        }}
      >
        See you on launch day.
      </h2>
      <p
        className="mb-8"
        style={{
          fontSize: "0.98rem",
          lineHeight: 1.6,
          color: "var(--tone-fg-2)",
        }}
      >
        We&apos;ll send a single email to{" "}
        <strong style={{ color: "var(--tone-fg)" }}>{email}</strong>{" "}
        the moment Courtsy is live on the App Store.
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
        <span className="mono-label" style={{ color: "inherit" }}>
          Close
        </span>
      </button>
    </div>
  );
}
