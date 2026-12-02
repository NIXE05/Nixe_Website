"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { Horizon, HZ_PAD } from "@/components/Horizon";
import { Plate, PlateInner, SectionHead } from "@/components/Plate";
import { Motif } from "@/components/ServiceMotif";
import { requestIntent, type IntentValue } from "@/lib/intent";

/**
 * The two things NIXE does for clients, either side of the products we build (the user, 2026-11-19: the homepage
 * says three things, websites, our products, and cybersecurity, and nothing else). 01 is light: the hero's dark
 * lifts off it as a sunrise (components/Horizon.tsx). 03 is dark, and Products' foot meets it as a glow. Each has the
 * old Services plate's assembly beside it (components/ServiceMotif.tsx: the web page raised out of its DOM, the lock
 * cylinder in its gimbals), built by the visitor's scroll, inked dark on the light plate.
 */

type Item = { title: string; body: string };

function OfferPlate({
  id,
  tone,
  index,
  label,
  headline,
  kicker,
  items,
  motif,
  children,
  ask,
  intent,
}: {
  id: string;
  tone: "paper" | "night";
  index: string;
  label: string;
  headline: string[];
  kicker: string;
  items: Item[];
  /** Which assembly (ServiceMotif SCENES): 0 security, 3 websites. */
  motif: number;
  children?: ReactNode;
  ask: string;
  intent: IntentValue;
}) {
  return (
    <Plate id={id} tone={tone} index={index} className="overflow-x-clip" style={tone === "paper" ? { paddingTop: HZ_PAD } : undefined}>
      {/* Out of the hero's night: the dark at the boundary is its lit floor (daylight.css --hero-foot). */}
      {tone === "paper" && <Horizon edge="top" kind="sun" from="var(--hero-foot)" />}
      <PlateInner>
        <SectionHead index={index} label={label} headline={headline} kicker={kicker} className="mb-12 md:mb-16" />
        <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[1fr_minmax(0,0.85fr)] lg:gap-16">
          <div>
            <ol className="m-0 grid list-none grid-cols-1 gap-x-10 p-0 sm:grid-cols-2">
              {items.map((it, i) => (
                <li key={it.title} className="py-6" style={{ borderTop: "1px solid var(--tone-line)" }}>
                  <p className="mono-label svc-num m-0 mb-3">{String(i + 1).padStart(2, "0")}</p>
                  <h3 className="of-title m-0">{it.title}</h3>
                  <p className="svc-body m-0 mt-2">{it.body}</p>
                </li>
              ))}
            </ol>
            {children}
            <div className="svc-ask-row">
              <a href="#contact" className="svc-ask" onClick={() => requestIntent(intent)}>
                {ask}
                <span aria-hidden className="svc-ask-arrow">
                  →
                </span>
              </a>
            </div>
          </div>
          <div className="svc-motif-bleed lg:sticky lg:top-24">
            <Motif index={motif} />
          </div>
        </div>
      </PlateInner>
    </Plate>
  );
}

const proof = (href: string, name: string) => (
  <Link href={href} prefetch={false} className="svc-proof">
    {name}
  </Link>
);

/**
 * Client sites we built and run. Each is a real client the owner named (2026-11-19: VRV Associates), described only
 * from their own site. `shot` is a capture of their homepage under public/clients/, or null to show the card without
 * one (vrvassociates.ca sits behind a bot check that a headless browser cannot pass: capture it by hand).
 */
const CLIENTS: { name: string; line: string; where: string; url: string; host: string; shot: string | null }[] = [
  {
    name: "VRV Associates",
    line: "Engineering and project management for power and energy infrastructure.",
    where: "Greater Toronto Area",
    url: "https://vrvassociates.ca/",
    host: "vrvassociates.ca",
    shot: null,
  },
];

export function Websites() {
  return (
    <OfferPlate
      id="websites"
      tone="paper"
      index="01"
      label="Websites"
      headline={["Your website,", "handled end", "to end."]}
      kicker="From the domain to launch day and every update after: we design it, build it, host it and look after it, so you can get on with running your business."
      items={[
        { title: "Domain and hosting", body: "We register your domain, set up fast, secure hosting, and keep the renewals and certificates in order." },
        { title: "Design and build", body: "A site designed around what you sell, quick on every phone, and written so visitors know what to do next." },
        { title: "Online storefronts", body: "Your products, cart, payments and orders, set up so you can sell online from day one." },
        { title: "Care after launch", body: "Updates, backups, security fixes and changes whenever you need them. One team to call." },
      ]}
      motif={3}
      ask="Talk to us about a website"
      intent="websites"
    >
      <p className="svc-body mt-8 mb-0 max-w-[46ch]">
        You are scrolling the proof: this site and the pages for {proof("/clavis", "Clavis")}, {proof("/pico", "Pico")}, {proof("/regia", "Regia")} and{" "}
        {proof("/courtsy", "Courtsy")} are our own work.
      </p>
      <div className="mt-10">
        <p className="mono-label m-0 mb-4" style={{ color: "var(--tone-fg-3)" }}>
          Client work
        </p>
        {CLIENTS.map((c) => (
          <a key={c.host} href={c.url} target="_blank" rel="noopener noreferrer" className="of-client" data-cursor="Visit ↗">
            {c.shot && <img src={c.shot} alt={`The ${c.name} website`} className="of-client-shot" loading="lazy" />}
            <span className="of-client-body">
              <span className="of-client-name">{c.name}</span>
              <span className="of-client-line">{c.line}</span>
              <span className="mono-label of-client-meta">
                {c.where} · {c.host} <span aria-hidden>↗</span>
              </span>
            </span>
          </a>
        ))}
      </div>
    </OfferPlate>
  );
}

/**
 * Case studies. Each says only what is public (the owner's rule since the ValleyRAT teaser): the threat by name and
 * kind, the sector and the region. Never the client, the city, dates, how it got in, what it did, indicators or
 * attribution, and nothing that reads as if the write-up were published.
 */
const CASES: { status: string; title: string; note: string }[] = [
  { status: "Case study in progress", title: "ValleyRAT at a hotel in Tamil Nadu", note: "ValleyRAT is a remote-access trojan." },
];

export function Security() {
  return (
    <OfferPlate
      id="security"
      tone="night"
      index="03"
      label="Cybersecurity"
      headline={["Security that", "holds up when", "it's tested."]}
      kicker="We help organisations find their weak points before someone else does, and close them: assessments, incident response and security consulting that ends in fixes, not just findings."
      items={[
        { title: "Security assessments", body: "Architecture reviews, threat models and cloud audits, so you know where you stand." },
        { title: "Incident response", body: "When something gets in: contain it, find out how, and close the way it came." },
        { title: "Hardening", body: "The fixes themselves, made with your team, not a report left on a shelf." },
        { title: "Ongoing consulting", body: "A security partner on call, for organisations without a security team of their own." },
      ]}
      motif={0}
      ask="Talk to us about a security review"
      intent="cybersecurity"
    >
      <div className="mt-10">
        <p className="mono-label m-0 mb-4" style={{ color: "var(--tone-fg-3)" }}>
          Case studies
        </p>
        {CASES.map((c) => (
          <div key={c.title} className="svc-case mt-0">
            <p className="mono-label svc-case-label">
              <span className="svc-case-dot" aria-hidden />
              {c.status}
            </p>
            <p className="svc-case-title">{c.title}</p>
            <p className="svc-case-note mb-0">{c.note}</p>
          </div>
        ))}
      </div>
    </OfferPlate>
  );
}
