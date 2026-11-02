/* Clavis demo booking. The website talks to Nixe OS's public booking functions
   (nixe-os repo: supabase/functions/booking-slots and booking-create). They run
   without a key (verify_jwt = false) and answer any origin, so the browser calls
   them directly; the bot check is Cloudflare Turnstile, verified on the server. */

const FUNCTIONS = "https://vkpwcymugjqnmnlkgbyi.supabase.co/functions/v1";

/** Where every "Book a Demo" on /clavis goes: the Book a demo plate (it is also all of /clavis/demo, so the nav works there too). */
export const CLAVIS_DEMO_HREF = "#book";

/** The Nixe OS booking link that takes Clavis demos (Availability → Booking links, slug "clavis-demo"). */
export const CLAVIS_DEMO_SLUG = "clavis-demo";

/** Public by design. The Turnstile widget must list nixe.in among its hostnames; unset, the page offers the request form instead. */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_BOOKING_SITE_KEY ?? "";

/** booking-slots: the host's open start times (ISO), or a paused link. */
export interface SlotsData {
  paused?: boolean;
  message?: string;
  host_first_name?: string;
  title?: string;
  durations?: number[];
  duration?: number;
  until?: string;
  slots?: string[];
}

/** booking-create: the booked meeting, or why not (error + message). */
export interface BookData {
  paused?: boolean;
  error?: string;
  message?: string;
  start?: string;
  end?: string;
  meet_url?: string | null;
  host_email?: string;
}

/** One call: { status, data }. A dropped connection is status 0. */
async function call<T>(fn: string, body: Record<string, unknown>): Promise<{ status: number; data: T | null }> {
  try {
    const r = await fetch(`${FUNCTIONS}/${fn}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug: CLAVIS_DEMO_SLUG, ...body }),
    });
    return { status: r.status, data: (await r.json().catch(() => null)) as T | null };
  } catch {
    return { status: 0, data: null };
  }
}

/** `from` is a day in the guest's zone (YYYY-MM-DD); at most 14 days per call. */
export const getSlots = (b: { from: string; days: number; tz: string; duration?: number }) => call<SlotsData>("booking-slots", b);

export const createBooking = (b: { start: string; duration: number; tz: string; name: string; email: string; note: string; turnstile_token: string }) =>
  call<BookData>("booking-create", b);
