import Link from "next/link";
import type { ReactNode } from "react";

import { Contents, DrawnRule, HomeMark, SlideLink } from "@/app/_privacy/client";
import {
  Callout,
  Corners,
  MUTED,
  Section,
  Table,
  bodyStyle,
  captionStyle,
  dashStyle,
  linkClass,
  linkStyle,
  subHeaderStyle,
} from "@/app/_privacy/sheet";
import { Footer } from "@/components/Footer";
import { SmoothScroll } from "@/components/SmoothScroll";
import { DraftHeadline } from "@/components/schematic/DraftHeadline";

/* ─────────────────────────────────────────────────────────────
   Pico support: the Support URL in App Store Connect.

   A sibling of /pico/privacy, built from the same app/_privacy pieces.
   PolicySheet and ProductRow hard-code "Privacy Policy", so their frame
   is repeated here with the same markup and classes.

   Every name and path was checked against build 14 (a6e4cc6,
   version 2) in pico-ios:
     · Free vs Plus: PlusComparison.swift, PlusLimits (80 entries a
       month, 3 bills, 1 book) and Transaction.freeLimitSources.
     · Trial and renewal wording: PlusOfferParts.terms(for:);
       14 days = the yearly offer's P2W; reminder 2 days before
       (PlusTrialReminder.leadDays).
     · Restore Purchases / Manage subscription: PlusSettingsSection;
       "Restore" on the offer: PlusPaywall.
     · Version and build: About.swift. Home Screen name "Pico Budget":
       INFOPLIST_KEY_CFBundleDisplayName.
     · Data: SettingsRoot (Data section), ExportImportView,
       EraseAllDataSheet, RestoringFromCloudView, CloudSyncRow.
     · Quick Capture: CaptureSettingsView (guides, Try it, the Siri
       hint) and PicoShortcuts (phrases).
     · iPad: AppShell (sidebar in a wide window), CaptureSettingsView's
       iPhone-only row, PicoLayout.inputExtras (receipt drop).
   Nothing pre-release, nothing unbuilt, no reply-time promises:
   App Review reads this page.
   ───────────────────────────────────────────────────────────── */

const UPDATED = "5 November 2026";
const CONTACT = "nixe.cxt@gmail.com";
const TERMS_URL = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";

/** One list feeds both the contents rail and the section headings. */
const S = {
  contact: { num: "01", title: "Contact us", id: "contact" },
  plus: { num: "02", title: "Pico Plus", id: "plus" },
  data: { num: "03", title: "Your data", id: "data" },
  capture: { num: "04", title: "Quick Capture", id: "capture" },
  ipad: { num: "05", title: "Pico on iPad", id: "ipad" },
  legal: { num: "06", title: "Privacy and terms", id: "legal" },
};

const CELLS = [
  ["Product", "Pico"],
  ["Document", "Support"],
  ["Platform", "iPhone · iPad"],
  ["Last updated", UPDATED],
] as const;

function Email() {
  return (
    <a href={`mailto:${CONTACT}`} className={linkClass} style={linkStyle}>
      {CONTACT}
    </a>
  );
}

function Wordmark() {
  return (
    <span
      className="select-none tracking-[0.12em]"
      style={{ fontFamily: "var(--font-jakarta), system-ui, sans-serif", fontSize: "1.1rem", fontWeight: 800 }}
    >
      PICO
    </span>
  );
}

/** Pico's dashed list, as on the privacy policy. */
function Dashes({ items }: { items: ReactNode[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0" style={bodyStyle}>
      {items.map((item, i) => (
        <li key={i} className="flex gap-4">
          <span aria-hidden className="mt-[0.7em] block h-px w-5 shrink-0" style={dashStyle} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────
export default function PicoSupportPage() {
  return (
    <>
      <SmoothScroll />

      <main>
        {/* Title plate */}
        <header data-tone="bone" className="plate plate-bone">
          <div className="mx-auto max-w-[1440px] px-6 md:px-10" style={{ paddingTop: "clamp(24px, 4.5vh, 44px)" }}>
            <div className="relative flex items-center justify-between gap-6 pb-4">
              <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
                PICO · HELP
              </span>
              <HomeMark />
              <DrawnRule />
            </div>

            <DraftHeadline
              as="h1"
              lines={["Support"]}
              lh={0.92}
              className="mt-14 uppercase md:mt-[clamp(64px,12vh,136px)]"
              style={{
                fontSize: "clamp(3rem, 7.4vw, 7.5rem)",
                fontWeight: 800,
                letterSpacing: "-0.04em",
                color: "var(--tone-fg)",
              }}
            />

            {/* Title block */}
            <div
              className="relative mt-[clamp(40px,7vh,80px)] grid grid-cols-2 md:grid-cols-[repeat(4,1fr)_auto]"
              style={{ borderTop: "1px solid var(--tone-line)" }}
            >
              <Corners />
              {CELLS.map(([k, v]) => (
                <div key={k} className="flex flex-col gap-1.5 py-5 pr-4">
                  <span className="mono-label" style={{ color: MUTED, fontSize: "0.56rem" }}>
                    {k}
                  </span>
                  <span className="mono-label" style={{ color: "var(--tone-fg)" }}>
                    {v}
                  </span>
                </div>
              ))}
              <div className="col-span-2 flex items-center pb-6 pt-1 md:col-span-1 md:justify-end md:py-5">
                <SlideLink href="/pico" label="← Back to Pico" />
              </div>
            </div>
          </div>
        </header>

        {/* The sheet */}
        <div
          data-tone="paper"
          className="plate plate-paper"
          style={{ paddingTop: "clamp(48px, 8vh, 96px)", paddingBottom: "clamp(88px, 13vh, 168px)" }}
        >
          <div className="mx-auto max-w-[1440px] px-6 md:px-10 lg:grid lg:grid-cols-[15rem_minmax(0,42.5rem)] lg:gap-x-16 xl:gap-x-24">
            <aside className="mb-12 lg:mb-0 print:hidden">
              <Contents items={Object.values(S)} />
            </aside>
            <article className="[&_blockquote]:max-w-[37rem] [&_code]:font-[family-name:var(--font-jetbrains)] [&_code]:text-[0.86em] [&_ol]:max-w-[37rem] [&_p]:max-w-[37rem] [&_strong]:text-[color:var(--tone-fg)] [&_ul]:max-w-[37rem]">
              {/* Preamble */}
              <div>
                <p style={{ ...bodyStyle, fontSize: "1.05rem" }}>
                  Help with <strong>Pico</strong>, the personal finance app for iPhone and iPad by
                  NIXE Labs. On your Home Screen it is called Pico Budget.
                </p>
                <p className="mt-4" style={bodyStyle}>
                  This page answers the common questions. For anything else, email <Email />.
                </p>
              </div>

              <Section {...S.contact}>
                <p style={bodyStyle}>
                  Write to <Email />. It helps to include:
                </p>
                <Dashes
                  items={[
                    "Your device: which iPhone or iPad.",
                    <>
                      Your iOS or iPadOS version: in the Settings app, <strong>General › About</strong>.
                    </>,
                    <>
                      Pico&rsquo;s version and build: in Pico, <strong>Settings › About Pico</strong> shows
                      them under the name.
                    </>,
                    "What happened, what you expected instead, and the steps that lead to it. A screenshot or screen recording helps.",
                  ]}
                />
                <p style={captionStyle}>
                  Nothing you enter in Pico reaches us, so we can&rsquo;t look anything up or recover
                  lost data for you. Please don&rsquo;t send a backup file or full account numbers.
                </p>
              </Section>

              <Section {...S.plus}>
                <p style={bodyStyle}>
                  Pico is free to use. <strong>Pico Plus</strong> is an optional in-app purchase:
                  monthly, yearly, or lifetime (one payment). The app shows the price for your
                  country.
                </p>

                <Table
                  headers={["What you get", "Free", "Plus"]}
                  rows={[
                    ["Budgets, net worth and IOUs", "Yes", "Yes"],
                    ["Four currencies (CAD, INR, SGD, USD), iCloud sync and backup", "Yes", "Yes"],
                    ["Expenses and income", "80 a month", "No limit"],
                    ["Bills and subscriptions", "3", "No limit"],
                    ["Books", "1", "No limit"],
                    ["Categories", "Built-in", "Your own"],
                    ["Split bills and saved groups", "No", "Yes"],
                    ["Investments and holdings", "No", "Yes"],
                    ["Loans and fixed deposits", "No", "Yes"],
                    ["Card EMIs and instalment plans", "No", "Yes"],
                    ["Trips and the globe", "No", "Yes"],
                    ["Bill calendar and forecast", "No", "Yes"],
                    ["Home Screen widgets", "No", "Yes"],
                  ]}
                />
                <p style={captionStyle}>
                  The 80 entries reset at the start of each month. Spends logged by Siri, Apple Pay,
                  a bank message or a receipt count. Transfers, refunds and bills that post
                  themselves don&rsquo;t.
                </p>

                <h3 style={subHeaderStyle}>The free trial</h3>
                <p style={bodyStyle}>
                  The yearly plan starts with 14 days free for new subscribers; Pico shows the trial
                  only when your Apple Account can still take it. Cancel at least a day before the
                  trial ends and you won&rsquo;t be charged. While it runs, Pico&rsquo;s Settings
                  shows the date it ends, and if you allow notifications, Pico reminds you two days
                  before the first charge.
                </p>

                <h3 style={subHeaderStyle}>Restore a purchase</h3>
                <p style={bodyStyle}>
                  In Pico, open Settings and tap <strong>Restore Purchases</strong> in the Pico Plus
                  section. The Pico Plus offer also has <strong>Restore</strong> at the top. Plus
                  belongs to the Apple Account that bought it, so it comes back on a new iPhone or
                  iPad, or after you reinstall Pico, while you are signed in with that account.
                </p>

                <h3 style={subHeaderStyle}>Manage or cancel</h3>
                <p style={bodyStyle}>
                  In the Settings app on your iPhone or iPad, tap your name, then{" "}
                  <strong>Subscriptions</strong>, and choose Pico. If you subscribe, Pico&rsquo;s
                  Settings also has <strong>Manage subscription</strong>, which opens the same page
                  from Apple. A subscription renews automatically until you cancel, so cancel at
                  least a day before it renews. Plus stays on until the end of the period you paid
                  for. Lifetime is a single payment and never renews.
                </p>

                <h3 style={subHeaderStyle}>Refunds</h3>
                <p style={bodyStyle}>
                  Apple takes the payment for Pico Plus, so refunds go through Apple. Request one
                  at{" "}
                  <a href="https://reportaproblem.apple.com" className={linkClass} style={linkStyle}>
                    reportaproblem.apple.com
                  </a>
                  .
                </p>

                <Callout title="If Plus ends">
                  Nothing you made is deleted. The books, holdings, loans, trips, categories and
                  bills you created stay, and you can still open and change them. You can&rsquo;t
                  start new ones, and the widgets, the bill calendar and the forecast need Plus.
                </Callout>
              </Section>

              <Section {...S.data}>
                <p style={bodyStyle}>
                  Pico has no account: nothing to sign in to, and no password to reset. Your books
                  are stored on your device and, with iCloud Sync on, in a private database in your
                  own iCloud that we can&rsquo;t read. The <strong>iCloud Sync</strong>{" "}switch is in
                  Pico&rsquo;s Settings, under Data. After changing it, quit and reopen Pico.
                </p>

                <h3 style={subHeaderStyle}>Moving to a new iPhone or iPad</h3>
                <Dashes
                  items={[
                    <>
                      With iCloud Sync on, use the same Apple Account on the new device, then
                      install and open Pico. Your books come back from iCloud, which
                      usually takes a moment; Pico may show <strong>Restoring from iCloud</strong>{" "}
                      while they arrive.
                    </>,
                    <>
                      Without iCloud, export a backup on the old device (see below), move the file
                      with AirDrop or Files, and on the new one choose <strong>Import Backup</strong>,
                      then <strong>Replace everything</strong>.
                    </>,
                    <>
                      Pico Plus comes back with your Apple Account. If it doesn&rsquo;t show, tap{" "}
                      <strong>Restore Purchases</strong>.
                    </>,
                    <>
                      Apple Pay and bank-message automations may not move across. Check they are in
                      the Shortcuts app, or set them up again from{" "}
                      <strong>Settings › Quick Capture</strong>.
                    </>,
                  ]}
                />

                <h3 style={subHeaderStyle}>Backups</h3>
                <p style={bodyStyle}>
                  <strong>Settings › Export / Import › Export Backup</strong> saves everything into
                  one file: books, accounts and balances, transactions, categories, budgets,
                  recurring items, savings, holdings and exchange rates. Keep it in Files or iCloud
                  Drive, or AirDrop it to another device. <strong>Import Backup</strong> can
                  replace everything, after saving a safety copy of your current data, or merge the
                  backup into what is already there.
                </p>
                <p style={bodyStyle}>
                  Before an import replaces your data, and before Erase All Data or Delete All
                  Transactions unless you switch off <strong>Save a backup first</strong>, Pico
                  saves a safety copy and keeps the last five under <strong>Safety Copies</strong> on
                  the same page. Emptying the Recycle Bin makes no copy. Safety copies stay inside
                  Pico and are lost if you delete the app, so export a file now and then.
                </p>

                <Callout title="Sync is not a backup">
                  iCloud copies a deletion to your other devices like any other change. Deleted
                  entries go to <strong>Settings › Recycle Bin</strong>, where you can restore them
                  until it is emptied. Export a file before you do anything big.
                </Callout>

                <h3 style={subHeaderStyle}>Erase All Data</h3>
                <p style={bodyStyle}>
                  <strong>Settings › More Settings › Erase All Data</strong> deletes everything:
                  books, accounts, categories, budgets and history. Pico then opens like a new
                  install. It offers to save a backup first. With iCloud Sync on, the deletion syncs
                  too, so Pico is cleared on your other devices. To keep your iCloud copy, switch off
                  iCloud Sync, reopen Pico, then erase.
                </p>
              </Section>

              <Section {...S.capture}>
                <p style={bodyStyle}>
                  Quick Capture logs a spend without the keypad. Its settings, setup guides and a
                  test box are in <strong>Settings › Quick Capture</strong>.
                </p>

                <h3 style={subHeaderStyle}>Siri</h3>
                <p style={bodyStyle}>
                  Say &ldquo;Hey Siri, log an expense in Pico&rdquo;. Siri asks what you spent and
                  where; answer with the amount and the place, like &ldquo;340 Swiggy, note team
                  lunch&rdquo;. You can also ask &ldquo;How much is left in my Pico budget?&rdquo; or
                  say &ldquo;Undo my last Pico entry&rdquo;. Logging a spend also works from the
                  Action Button, Spotlight and Control Center.
                </p>
                <p style={bodyStyle}>
                  Your requests appear under <strong>Recent Siri requests</strong>{" "}on the Quick
                  Capture page. If you asked and nothing shows up there, Siri didn&rsquo;t reach
                  Pico: say the app&rsquo;s full name, &ldquo;Pico Budget&rdquo;, as in &ldquo;Hey
                  Siri, log an expense in Pico Budget&rdquo;. If Siri says logging with Siri is off,
                  turn it back on under <strong>Siri &amp; Action Button</strong> on the same page.
                </p>

                <h3 style={subHeaderStyle}>Apple Pay and bank messages, on iPhone</h3>
                <p style={bodyStyle}>
                  No app can read your messages or your Wallet on its own, Pico included. Instead,
                  you make an automation once in Apple&rsquo;s Shortcuts app that hands each Apple
                  Pay payment, or each debit message from your bank, to Pico. On the Quick Capture
                  page, tap <strong>Set it up</strong> under Apple Pay or Bank messages. The guide
                  has an <strong>Open Shortcuts</strong> button and every step, and shows{" "}
                  <strong>Working</strong>{" "}once the first payment or message reaches Pico. In
                  Shortcuts, Pico&rsquo;s actions are <strong>Log Card Payment</strong> and{" "}
                  <strong>Log Bank SMS</strong>.
                </p>
                <p style={bodyStyle}>
                  By default, spends from Apple Pay and bank messages wait on Home for a quick check,
                  and spends you tell Siri are saved straight away, once Siri has asked about anything
                  Pico couldn&rsquo;t tell, such as how you paid. Each source&rsquo;s{" "}
                  <strong>New spends</strong>{" "}setting changes that. Bank credits, OTPs and
                  &ldquo;will be debited&rdquo; reminders are ignored on purpose.
                </p>

                <h3 style={subHeaderStyle}>When a spend doesn&rsquo;t arrive</h3>
                <p style={bodyStyle}>
                  <strong>Try it</strong>, on the Quick Capture page, shows what Pico reads from a
                  pasted bank message or a typed spend such as &ldquo;340 swiggy&rdquo;, without
                  saving anything. If Pico can&rsquo;t read a message there, it can&rsquo;t read it
                  from the automation either. Each guide also ends with fixes under{" "}
                  <strong>If nothing shows up</strong>. The usual ones:
                </p>
                <Dashes
                  items={[
                    <>
                      In Shortcuts, the automation must say <strong>Run Immediately</strong>.
                    </>,
                    "For bank messages, the sender must match exactly. Copy it from one of your bank’s texts.",
                    "Only Apple Pay on that iPhone triggers the Apple Pay automation. A physical card, or a card typed into a website, won’t.",
                  ]}
                />
              </Section>

              <Section {...S.ipad}>
                <p style={bodyStyle}>
                  Pico on iPad is the same app. With iCloud Sync on and the same Apple Account on
                  both devices, it shows the same books. In a wide window the tabs move into a
                  sidebar, which also gives Recurring, Savings, Trips &amp; events and People pages
                  of their own; in a narrow window Pico keeps the tab bar. Pico needs iOS or iPadOS
                  26.1 or later.
                </p>
                <Dashes
                  items={[
                    "Siri and receipts work on iPad too, and you can drag a receipt photo or PDF onto Pico.",
                    "Apple Pay and bank-message automations run on the iPhone that receives the payment or message. What they log appears on the iPad once it is saved.",
                    "Spends waiting for a check stay on the device that caught them until you confirm them there.",
                    <>
                      Pico Plus works on both. If it doesn&rsquo;t show on one, tap{" "}
                      <strong>Restore Purchases</strong> there.
                    </>,
                  ]}
                />
              </Section>

              <Section {...S.legal}>
                <p style={bodyStyle}>
                  How Pico handles your information is set out in the{" "}
                  <Link href="/pico/privacy" className={linkClass} style={linkStyle}>
                    Pico privacy policy
                  </Link>
                  . In short: there is no account, no analytics and no advertising, and nothing you
                  enter reaches us.
                </p>
                <p style={bodyStyle}>
                  Pico&rsquo;s Terms of Use are{" "}
                  <a href={TERMS_URL} className={linkClass} style={linkStyle}>
                    Apple&rsquo;s standard licence agreement
                  </a>{" "}
                  for apps from the App Store. You can open both from the app, under{" "}
                  <strong>Settings › About Pico</strong> and on every Pico Plus offer.
                </p>
              </Section>
            </article>
          </div>
        </div>
      </main>

      {/* The privacy sheet's closing row, captioned for this page. */}
      <div data-tone="ink" className="plate plate-ink print:hidden">
        <div className="mx-auto max-w-[1440px] px-6 md:px-10">
          <div className="flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between md:py-12">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Wordmark />
              <span className="mono-label" style={{ color: "var(--tone-fg-3)" }}>
                A NIXE product · Support
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <SlideLink href="/pico" label="← Back to Pico" />
              <SlideLink href="/" label="← Back to NIXE" />
            </div>
          </div>
        </div>
      </div>
      <div className="print:hidden">
        <Footer sheet="S / 01" />
      </div>
    </>
  );
}
