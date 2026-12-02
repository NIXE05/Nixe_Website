# /clavis: the directors, signed, and a visiting card for each (2026-12-01)

## Intent

The owner wants the people behind Clavis on /clavis: "an about section inside the clavis with 4 people", with "a wow factor … the reveal of each person". Each director will also carry a printed visiting card with a QR code that opens "the respective person's profile card" on the scanner's phone. Mobile matters: every scan happens on a phone.

The four directors, with their copy as the owner gave it (use it word for word):

| Order | Name | Role | Bio |
|---|---|---|---|
| 1 | Akash Lakshmipathy | Director · Lead developer | AI software engineer, 4 years at FourKites building production LLM agents, RAG and MLOps. B.E. Computer Science, SKCET Coimbatore. |
| 2 | Abishek Palaniappan | Director · Hotelier | Executive Director, Abi’s Hotels, Thanjavur. MSc International Hotel Management, University of Surrey. Ex-front desk, Radisson Blu London Heathrow. |
| 3 | Sivaram Palaniswamy | Director · Business | Founder and CEO, GreenECM Technologies, Coimbatore: enterprise software for clients in India, Europe and the US. |
| 4 | Harish Sivaram | Co-Founder · UI/UX · Security Researcher | AI security engineer, ex-eSentire. Master’s in Cybersecurity and Threat Intelligence, University of Guelph, Canada. |

The order is the owner's mock (2×2: Akash, Abishek / Sivaram, Harish). In the mock Harish's name links out (↗); the target is still to come from the owner.

## Approaches offered, and the owner's picks

**The reveal** (offered with previews):

- The card in your hand. Matte black visiting cards dealt face down that turn over; a light under the cursor; tap a card for its QR side. (Recommended, not picked.)
- Lights on at Clavis Hotel. A door per person in the night's corridor, each room's welcome light coming on. Heavier, and more hotel mood than people.
- **Signed** (picked). It follows on from the close: after "A NIXE × AHG partnership" draws itself, each director's initials draw in gold, stroke by stroke, and each signs by hand under their name, like signing a deed. The quietest and least new, and the site's own idiom.

**Portraits:** **gold initials, no photos** (picked), as the owner chose for NIXE's /team.

**What a scan offers besides the bio:** **Save contact, plus call, WhatsApp and email** (picked). Every detail on the page is public and can be scraped, so only details the owner chooses to publish go on it.

**The printed card:** **design it too** (picked): a print-ready front and back that looks exactly like the card on screen, with the QR on the back.

## Goals

- The close of /clavis gains the four directors, signed, and the moment reads as the partnership being signed.
- Each director has a page of their own, light enough to open instantly from a QR code on a phone, that shows their card and lets the scanner save the contact or reach them in one tap.
- A print-ready card per director, front and back, from the same design as the screen card.

## Non-goals

- No photos, no new fonts, no WebGL, no new pinned scroll.
- No team page outside /clavis. NIXE's /team stays a gated draft.
- No changes to the legal copy (see "For the owner").

## Anti-goals (a failure even if it works)

- **Anything invented about a real person.** The bios are the owner's, word for word. No contact detail, credential or link is filled in by guess.
- **A real signature.** The signature is each name set in the hand the intro writes in (Caveat), not anyone's own signature. A director's real signature on a public page is a forgery risk.
- **A QR code that stops working.** Once printed, a card's URL is permanent: it must never move or redirect away.
- **A scan that lands on the 3D night.** /clavis opens on three.js; a phone that only wants one person must not load it.
- **Stutter.** The reveal plays on its own clock, never scrubbed, never pinned, and costs no frame (the site's rule: measure it).

## The design

### 1. Signed, on /clavis (the close)

The close (`ClavisSignOff`, ink) keeps its lockup and its line. Under them, a **board of the four directors**: two columns from `md` up (the mock's 2×2), one column on phones.

Each director, centred in their cell:

1. **A seal.** A thin gold ring with the director's initials inside, constructed the way NIXE's mark is (`lib/mark.ts`): each letter a centre-line stroked heavy and clipped to the cap band, proportioned on Plus Jakarta Sans 800. Letters needed: A, L, P, S, H.
2. The **name** (Jakarta 800, ivory), a link to the director's own page.
3. The **role** (mono caps, champagne gold `#d6b26c`, the close's gold).
4. The **bio** (the plate's second text step).
5. **The signature**: the name in the hand (Caveat), gold, written over a gold hairline. The signatures in a row sit on one line (each cell's signature is pushed to the cell's foot).

**The reveal plays once per director, as that director comes into view, on its own clock:**

- the ring draws, then the letters stroke by stroke (`stroke-dashoffset`, as the close draws NIXE);
- the name rises, the role and the bio follow;
- the signing line draws from the left, and the hand writes the name over it (a clip-path wipe, as the intro writes its line).

About 2.6 s per director. **They sign in turn:** a director who comes into view while another is signing waits for a short gap (a queue), so on a desktop, where the board comes into view whole, the four sign one after another. **Nothing signs before the lockup above has finished drawing.** On a phone each director signs as they reach the screen. Under reduced motion everything shows finished.

### 2. A page per director: `nixe.in/clavis/team/<first name>`

`/clavis/team/akash`, `/abishek`, `/sivaram`, `/harish`. These are printed, so they are permanent. The QR codes encode `https://nixe.in/clavis/team/<slug>`.

The page lives under /clavis, so it wears Clavis's theme, and it loads no three.js and no intro. Phone first:

- Clavis's nav, its "Book a Demo" going to `/clavis/demo` (there is no `#book` here).
- **The card**, as printed (front), centred and full width on a phone. Its seal, name and details draw in as the card does on /clavis. A button turns it over to its back (the QR), so someone without the paper card can scan it from the screen.
- **Save contact** (primary): a vCard (`/clavis/team/<slug>/contact.vcf`). Then Call, WhatsApp, Email, LinkedIn, each shown only if the owner has supplied it.
- The role, the bio and the signature, as on /clavis.
- A way into Clavis: the product, and "Book a Demo".
- The other three directors, small (seal and name), each linking to their page.
- The product row and the footer, as every Clavis page.

The pages are `noindex`, so the directors' phone numbers do not turn up in search results (they are still public to anyone with the link).

### 3. The card (screen and print)

One card component draws both the screen card and the print. Size **85 × 55 mm** (the option the owner picked; most Indian printers use 3.5 × 2 in, 89 × 51 mm, so it is confirmed with the owner before printing). The palette is the close's: Clavis's ink ground, ivory text, champagne gold.

- **Front:** the seal, the name, the role in gold, a short gold rule, then the contact lines (phone, email, `nixe.in/clavis`), and the Clavis wordmark.
- **Back:** the Clavis wordmark, "the key to running it all, intelligently." in the hand, "A NIXE × AHG partnership", and the QR code on an ivory tile (dark modules on light, with a quiet zone: the most reliable for every phone's camera).

Text is HTML sized in `--u`, a hundredth of the trim box's width, so the same markup is a 340 px card on a phone and 85 mm in print:

- **On screen,** `--u` is a container unit.
- **Without container units** (iOS 15), it is a width worked out from the page.
- **In print,** it is exactly 0.85 mm.

No type prints under 6 pt, and the contact lines print at 7 pt. The seal's ring is drawn thicker on the card than on the board, so it prints wider than 0.2 mm. Print is the same page under print CSS: each face on its own page at the bleed size (91 × 61 mm, 3 mm bleed), text at least 4 mm inside the trim.

`tools/clavis-cards/build.mjs` prints each director's two-page PDF (front, back) from the running site with Chromium into `tools/clavis-cards/out/`. Each QR code is decoded from its PDF before it is handed over.

### 4. QR codes

Made with the `qrcode` package at build time on the server (nothing is shipped to the browser): error correction M, a version-3 code (29 × 29) for these URLs, printed at least 18 mm square. Every code is decoded from its rendered card before it is handed over.

### 5. Save contact

vCard 3.0, UTF-8, CRLF line endings, values escaped. `N`, `FN`, `ORG` (Clavis), `TITLE` (the role), and the phone, email, LinkedIn and the director's page as far as the owner has supplied them. Served as `text/vcard` so iPhone shows its "Create New Contact" sheet and Android imports it. Built from the same data as the page, by a route handler made static at build.

Settled by research (2026-12-01; iOS Simulator, AOSP sources, the RFCs):

- **3.0, not 4.0.** Android's importer takes only 2.1 and 3.0, and 4.0 garbled "·" on iPhone.
- **LinkedIn goes in as a second `URL`,** labelled `item1.X-ABLabel:LinkedIn` for iPhone, because Android drops `X-SOCIALPROFILE`.
- **Folding never splits a character.** A fold through the bytes of "·" lost the TITLE on iPhone.
- **The download:** `attachment` with the person's name as the filename. iPhone shows its sheet either way.
- **In-app browsers** (Instagram, LinkedIn) may not save it at all, so the call and email links stand beside it.

### 6. Data

One list, `DIRECTORS`, read by the board, the pages, the cards, the vCards and the QR codes. Contact fields are optional; whatever is missing is simply not shown.

## Constraints from the site

- Theme: markup reads `--tone-*`, and Clavis's amber is never a button or body copy. The gold is the close's `#d6b26c`.
- Never scrub, never pin; triggered once, plays to the end (`never-stuck`).
- No filters, masks or blend modes on anything that moves. Animate `transform`, `opacity`, `stroke-dashoffset` and the signature's `clip-path` on small boxes only.
- Reduced motion shows everything finished, via the CSS media query (no hydration mismatch).
- Under the close's IntersectionObserver threshold (0.4): the board is a sibling of the lockup, never inside it, or a tall phone layout could stop the lockup ever reaching 40%.

## Verification

- `pnpm build` clean; `pnpm test` with a unit test for the vCard builder and for the glyph geometry.
- Screenshots of the close and a director's page at 1440 × 900 and 390 × 844, in Chromium and WebKit, mid-reveal and finished, and under reduced motion.
- Frame times through the reveal (no frame over 16.8 ms in Chromium).
- Every QR decoded from its printed PDF render; every vCard parsed.

## For the owner

- **Each director's phone (and whether it is on WhatsApp), email and LinkedIn**, as they want them published, and where Harish's ↗ goes.
- **The printer's card size.** Indian printers' standard is 3.5 × 2 in (89 × 51 mm: Vistaprint India, Printo). The front's vertical layout must be re-checked if it changes.
- **How the cards are printed:**
  - **Stock:** white stock with a printed dark ground, or black stock.
  - **Gold:** as ink, which is flat tan in CMYK, or foil. Vistaprint India does foil only in its own editor. Printo needs 12 pt and over.
  - **The file:** Vistaprint India takes our RGB PDFs. Printo wants CMYK with outlined fonts, which needs a conversion step.
- **Whether any detail is for the paper card only.** If so, the data splits, and print-only details must never deploy.
- **Legal copy:** /clavis/privacy says NIXE Labs is "a sole proprietorship operated by Harish Sivaram". With four directors on the same site, that reads wrong. Left alone until the owner decides.
- A preview deploy for the boss before production, as with every change to /clavis.

## Left to the builder

The exact timings and easings, the seal's size, the constructed letterforms (checked against Jakarta 800 by eye), the card's layout within the brief above, and the copy of the page's small labels.

## Revision, the same day: from Signed to opening credits

**Signed, built.** The owner: "There is no wow factor in here … I am expecting something like wow this is the best team reveal ever seen". The grid showed all four at once. It was small, unlit and storyless.

**Curtain Call, built.** A pinned dark stage and a WebGL spotlight that swung from person to person, one gesture each, with the house lights coming up on the lockup. After seeing its finale the owner asked for the Brooklyn Nine-Nine intro instead.

**The credits, built.** The owner's calls:

- in the team reveal, not at the top of the page;
- shots of the hotel at night (stills from the 3D night) and Clavis's real screens;
- no sound;
- it plays by itself once mostly in view, with Skip and Replay.

About seven seconds of hard cuts, tilted and pushing in. Each person's name slams in over the shot that fits what they do, and the NIXE × AHG lockup slams in as the title. The bios follow as cards under the stage, so the about content stays readable. Original material only: none of the show's music, footage, logo or type.

**Also asked for:**

- "Skip intro" on the page's opening intro, shown from its first second.
- "Skip the night ↓" on the 3D night, jumping to 01 What it runs.

## Revision: the night's last chapter, then Minted

**The night's last chapter, built.** The owner: "I am not satisfied understand the nature of the website … do the team reveal in that manner". The team was told in the 3D night's grammar over stills of Clavis Hotel, with no app screens (the owner's call). The owner: "there is no wow factor and I dont like reusing that same theme for the team reveal as well … do something innovative and creative".

**Minted, built.** Each person is a gold medal, struck in front of the visitor, in three.js:

- **The act.** A plain gold blank, turned on a lathe, spins in and settles. The die comes down: a flash, and the design flows out from the middle to the rim, stands up proud and settles. Only then do the person's name, role and bio rise beside it. Next (arrows, seals, a swipe, the arrow keys) flips it to a blank and strikes the next person. Untouched, it strikes the next every 7 s.
- **The face.** A guilloché of their own (Clous de Paris, barleycorn, a waving sunburst, a rosette), their name and role engraved round it as a coin's legend, and their initials frosted on a mirror cartouche, as on a proof coin. It is drawn in the browser, so no image files.
- **Why medals:** the gold initials were the one constant the owner liked through every version. A medal makes them a physical, premium object, and the strike is a reveal that belongs to it. Nothing in it is borrowed from the night.
- **Kept from before:** the card, the director pages, the QR codes and Save contact are unchanged. The NIXE × AHG lockup closes the plate under the medals and draws itself as it comes into view.

Measured and specified in CLAUDE.md ("The team: struck as medals").

## Revision: their own craft

**Minted** was turned down: "I need that wow factor no need for a golden coin I am expecting more from you". Every version so far had been one object or effect, repeated four times beside a bio: a product shot, not a reveal. Three directions were offered: each person revealed by their own craft; a kinetic sculpture of gold droplets spelling each name; and four monuments under silk, unveiled by the visitor. **The owner chose their own craft, with no photos.**

**Their own craft (current).** One pinned stage, one scroll gesture a person, the way a TV opening gives each cast member a shot that says who they are. Each act comes from the person's own bio:

- **Akash, Generated** (production LLM agents): static denoised into his name in 24 visible steps, and his bio streamed in like a reply. The pointer stirs the noise back in.
- **Abishek, Arriving** (hotelier, ex-front desk at Heathrow): a split-flap arrivals board clatters to his name and role. Flaps under the pointer flutter.
- **Sivaram, Connected** (clients in India, Europe and the US, from Coimbatore): a globe of 3,274 real cities. Arcs leave Coimbatore, each region lights as its arc lands, and the dots pour into his name.
- **Harish, Decrypted** (security researcher, UI/UX): ciphertext, a scan line, a designer's wireframe, then ink. The pointer encrypts letters again.
- **The finale:** the four names fall into Clavis's amber dot, and the NIXE × AHG partnership draws itself.

The stage shares one type and one layout across all four, so the acts read as one system. It follows the night's one-gesture rule, and its acts are made off the scroll so they never hold a frame. Built, measured and specified in CLAUDE.md ("The team: each by their own craft").
