import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ClavisWaitlistButton } from "@/components/ClavisWaitlistButton";
import { Footer } from "@/components/Footer";
import { Plate } from "@/components/Plate";

import { ClavisNav } from "../../_components/ClavisNav";
import { ClavisProductRow } from "../../_components/ProductRow";
import { CardBack, CardFront, VisitingCard } from "../../_components/team/Card";
import { DIRECTORS, director, phoneLabel, teamPath, teamUrl, whatsappUrl, type Director } from "../../_components/team/directors";
import { qrPath } from "../../_components/team/qr";
import { Seal } from "../../_components/team/Seal";

/* /clavis/team/<slug>: a director's own page, where the QR code on their printed visiting card lands (2026-12-01).
   Phone first, and light: no three.js, no intro, no smooth-scroll engine. The card as printed, the ways to reach
   them, the bio, their signature, then Clavis. The same page prints the card (clavis.css, "Print"): its two faces
   at the bleed size, one a page, which tools/clavis-cards/build.mjs saves as the printer's PDF. */

export const dynamicParams = false;

export function generateStaticParams() {
  return DIRECTORS.map((d) => ({ slug: d.slug }));
}

type Props = { params: Promise<{ slug: string }> };

/** The picture a shared link shows: Clavis's own (app/clavis/layout.tsx). */
const PREVIEW = { url: "/apps/clavis/wordmark-hd.png", alt: "Clavis, a hotel operating system by NIXE" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = director((await params).slug);
  if (!d) return {};
  return {
    title: `${d.name} · Clavis`,
    description: `${d.role}, Clavis. ${d.bio}`,
    alternates: { canonical: teamUrl(d.slug) },
    // The page carries a director's phone and email: keep it out of search results (it is still public to the link).
    robots: { index: false, follow: true },
    // The whole openGraph object replaces the layout's, so its picture is restated; twitter likewise names the person.
    openGraph: { title: `${d.name} · Clavis`, description: `${d.role}, Clavis.`, url: teamUrl(d.slug), siteName: "Clavis · NIXE", type: "profile", images: [PREVIEW] },
    twitter: { card: "summary_large_image", title: `${d.name} · Clavis`, description: `${d.role}, Clavis.`, images: [PREVIEW.url] },
  };
}

/** The page opens on night, so the browser chrome does too. */
export const viewport: Viewport = { themeColor: "#0A0807" };

/** Each way to reach them, only as the owner has supplied it. */
function Reach({ d }: { d: Director }) {
  const ways = [
    d.phone && { href: `tel:${d.phone}`, label: "Call", name: `Call ${phoneLabel(d.phone)}` },
    d.phone && d.whatsapp && { href: whatsappUrl(d.phone), label: "WhatsApp", name: `WhatsApp ${phoneLabel(d.phone)}` },
    d.email && { href: `mailto:${d.email}`, label: "Email", name: `Email ${d.email}` },
    d.linkedin && { href: d.linkedin, label: "LinkedIn", name: `${d.name} on LinkedIn` },
    d.site && { href: d.site, label: "Website", name: `${d.name}'s website` },
  ].filter((w): w is { href: string; label: string; name: string } => Boolean(w));
  return (
    <div className="vc-reach ds-up">
      <a className="vc-save" href={`${teamPath(d.slug)}/contact.vcf`}>
        Save contact
      </a>
      {ways.length > 0 && (
        <div className="vc-ways">
          {ways.map((w) => (
            <a key={w.label} href={w.href} aria-label={w.name} {...(w.href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})}>
              {w.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export default async function DirectorPage({ params }: Props) {
  const d = director((await params).slug);
  if (!d) notFound();
  const qr = qrPath(teamUrl(d.slug));
  return (
    <>
      <ClavisNav demoHref="/clavis/demo" />
      <main className="relative">
        <Plate tone="night" bare className="overflow-hidden">
          <div className="vc-page" data-on>
            <div aria-hidden className="vc-bloom" />
            <VisitingCard d={d} qr={qr} />
            <div className="vc-about">
              {/* The card above says who this is; the heading is for screen readers and search. */}
              <h1 className="sr-only">
                {d.name}, {d.role}, Clavis
              </h1>
              <Reach d={d} />
              <p className="vc-role-line ds-up">{d.role}</p>
              <p className="vc-bio ds-up">{d.bio}</p>
              <div aria-hidden className="ds-sign vc-sign">
                <span className="ds-hand">{d.name}</span>
              </div>
            </div>
            <div className="vc-clavis ds-up">
              <p>
                Part of the team behind <Link href="/clavis">Clavis</Link>, the hotel operating system: one system for the front desk, housekeeping, the
                kitchen and the accounts. A NIXE × AHG partnership.
              </p>
              <div className="vc-clavis-asks">
                <ClavisWaitlistButton href="/clavis/demo" />
                <Link href="/clavis" className="vc-see">
                  See Clavis →
                </Link>
              </div>
            </div>
            <nav aria-label="The rest of the team" className="vc-others ds-up">
              {DIRECTORS.filter((o) => o.slug !== d.slug).map((o) => (
                <Link key={o.slug} href={teamPath(o.slug)}>
                  <Seal initials={o.initials} />
                  <span>{o.name}</span>
                </Link>
              ))}
            </nav>
          </div>
        </Plate>
      </main>
      <ClavisProductRow />
      <Footer sheet="02 / 02" />
      {/* The card for the printer: hidden on screen, its two faces alone in print (clavis.css, "Print"). */}
      <div aria-hidden className="vc-print">
        <CardFront d={d} />
        <CardBack d={d} qr={qr} />
      </div>
    </>
  );
}
