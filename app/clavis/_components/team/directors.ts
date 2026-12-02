import type { Letter } from "./letters";

/**
 * The four directors of Clavis, in the owner's order (their mock, 2026-12-01). Names, roles and bios are the owner's,
 * word for word: these are real people, so nothing here is written or filled in by guess. Contact details appear only
 * once the owner has supplied them; whatever is missing is left off the page, the card and the vCard.
 *
 * Each director's page is printed on their visiting card as a QR code, so `teamUrl` must never change.
 */

export type Slug = "akash" | "abishek" | "sivaram" | "harish";

export interface Director {
  slug: Slug;
  name: string;
  /** For the vCard's N field. */
  given: string;
  family: string;
  initials: readonly [Letter, Letter];
  role: string;
  bio: string;
  /** E.164, e.g. "+919876543210". */
  phone?: string;
  /** The phone is on WhatsApp. */
  whatsapp?: boolean;
  email?: string;
  linkedin?: string;
  /** A site of their own (Harish's ↗ in the owner's mock). */
  site?: string;
}

export const DIRECTORS: readonly Director[] = [
  {
    slug: "akash",
    name: "Akash Lakshmipathy",
    given: "Akash",
    family: "Lakshmipathy",
    initials: ["A", "L"],
    role: "Director · Lead developer",
    bio: "AI software engineer, 4 years at FourKites building production LLM agents, RAG and MLOps. B.E. Computer Science, SKCET Coimbatore.",
  },
  {
    slug: "abishek",
    name: "Abishek Palaniappan",
    given: "Abishek",
    family: "Palaniappan",
    initials: ["A", "P"],
    role: "Director · Hotelier",
    bio: "Executive Director, Abi’s Hotels, Thanjavur. MSc International Hotel Management, University of Surrey. Ex-front desk, Radisson Blu London Heathrow.",
  },
  {
    slug: "sivaram",
    name: "Sivaram Palaniswamy",
    given: "Sivaram",
    family: "Palaniswamy",
    initials: ["S", "P"],
    role: "Director · Business",
    bio: "Founder and CEO, GreenECM Technologies, Coimbatore: enterprise software for clients in India, Europe and the US.",
  },
  {
    slug: "harish",
    name: "Harish Sivaram",
    given: "Harish",
    family: "Sivaram",
    initials: ["H", "S"],
    role: "Co-Founder · UI/UX · Security Researcher",
    bio: "AI security engineer, ex-eSentire. Master’s in Cybersecurity and Threat Intelligence, University of Guelph, Canada.",
  },
];

export const teamPath = (slug: Slug) => `/clavis/team/${slug}`;

/** What each card's QR code encodes. Printed, so permanent. */
export const teamUrl = (slug: Slug) => `https://nixe.in${teamPath(slug)}`;

export const director = (slug: string) => DIRECTORS.find((d) => d.slug === slug);

/** "+919876543210" → "+91 98765 43210": an Indian mobile in its usual groups; anything else as given. */
export const phoneLabel = (e164: string) => e164.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");

/** WhatsApp's click-to-chat link: the number in international form, digits only. */
export const whatsappUrl = (e164: string) => `https://wa.me/${e164.replace(/\D/g, "")}`;

/** RFC 2426 text escaping. */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");

/** RFC 2426 folding: no line over 75 octets, continued on a line that starts with a space. Never splits a character. */
function fold(line: string) {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
    }
    cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

/** The director's contact as a vCard 3.0 (Android's importer takes only 2.1 and 3.0; 4.0 garbled "·" on iPhone), CRLF
    line endings. */
export function vcard(d: Director) {
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${esc(d.family)};${esc(d.given)};;;`,
    `FN:${esc(d.name)}`,
    "ORG:Clavis",
    `TITLE:${esc(d.role)}`,
    d.phone && `TEL;TYPE=CELL,VOICE:${d.phone}`,
    d.email && `EMAIL;TYPE=INTERNET,WORK:${d.email}`,
    `URL:${teamUrl(d.slug)}`,
    // LinkedIn as a second URL, labelled the way iPhone labels one: Android's importer drops X-SOCIALPROFILE.
    d.linkedin && `item1.URL:${d.linkedin}`,
    d.linkedin && "item1.X-ABLabel:LinkedIn",
    "END:VCARD",
  ].filter((l): l is string => Boolean(l));
  return lines.map(fold).join("\r\n") + "\r\n";
}
