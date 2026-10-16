/**
 * Every word on /courtsy, in one place. The copy is the page's existing copy,
 * carried over unchanged from the pre-v2 build; only the layout around it moved.
 *
 * Facts are bounded by what /courtsy and /courtsy/privacy already state. In
 * particular: no UI framework is named anywhere for Courtsy, so none is named
 * here, and the backend facts (Supabase auth / realtime / storage, no analytics
 * SDKs, APNs, tokens in the Keychain) come from the privacy policy.
 */

export const STATUS = "iOS · Free in beta";
export const RELEASE = "v1.4 · Sessions update";

export const HEADLINE = ["Game on.", "Tabs settled."];

export const LEDE =
  "Courtsy is the iOS companion for court sports. Log every match, split the booking, and watch your win rate, streak, and rivalries grow with your crew.";

export const META = [
  { label: "3 Sports", value: "Badminton · Tennis · Squash" },
  { label: "4 Split types", value: "Equal · Shares · % · Custom" },
  { label: "Free in beta", value: "No credit card" },
] as const;

export const FEATURES = [
  {
    num: "01",
    title: "Stats that mean something to your group",
    desc: "Win rate, streaks, formats, plus the parts you actually argue about: best partner, biggest rival, head-to-head.",
  },
  {
    num: "02",
    title: "Tap a score. Done.",
    desc: "Singles, doubles, mixed. Pick your sport, players, score. Results auto-update everyone's stats and leaderboards.",
  },
  {
    num: "03",
    title: "Settle the court fee in seconds",
    desc: "Equal, unequal, percentage, shares. Pay-by counts, balances roll up across every session.",
  },
  {
    num: "04",
    title: "RSVP-driven sessions",
    desc: "Recurring bookings, max-player caps, waitlist. Everyone sees who's in before they pack the gear.",
  },
  {
    num: "05",
    title: "Best partners, worst rivals",
    desc: "The kind of social context only your group's data can reveal. See your wins together, head-to-heads, and edge.",
  },
  {
    num: "06",
    title: "Streaks that travel with you",
    desc: "Track your longest run, the matches that broke it, and the day you got it back. Plus your home court, calculated.",
  },
] as const;

export const FEATURES_KICKER =
  "Built around what actually happens on court day: sign up your crew, hit the courts, tap the score, split the bill, repeat next week.";

export const SCREENS_KICKER =
  "Performance dashboard, match history, score entry, expense splitting, session planning. Every screen is built for one-handed use mid-rally.";

/**
 * The five captures in public/apps/courtsy. Labels and notes describe what is
 * actually on each screen. (The pre-v2 alt text was written for a different
 * set and described screens that are not in these images.)
 */
export const SCREENS = [
  {
    src: "/apps/courtsy/screen-1.png",
    label: "Home",
    note: "Win rate, streak, matches and balance at a glance",
    alt: "Courtsy home screen: win rate, streak, matches played and balance, above the recent matches list",
  },
  {
    src: "/apps/courtsy/screen-2.png",
    label: "Match history",
    note: "Every result, filtered by sport",
    alt: "Courtsy match history, filtered by badminton, tennis or squash, with each score and who won",
  },
  {
    src: "/apps/courtsy/screen-3.png",
    label: "Expenses",
    note: "What you owe, and what is settled",
    alt: "Courtsy expenses: what you owe and recent shared costs, each marked unpaid or settled",
  },
  {
    src: "/apps/courtsy/screen-4.png",
    label: "Friends",
    note: "Start a crew, or join one with an invite code",
    alt: "Courtsy friends: create a group, join one with an invite code, and your groups and friends",
  },
  {
    src: "/apps/courtsy/screen-5.png",
    label: "Performance",
    note: "Win rate by format, rivals and recent form",
    alt: "Courtsy performance: win rate, results by format, player insights and recent form",
  },
] as const;

export const STEPS = [
  { num: "01", title: "Create", desc: "Spin up a group. Invite your regulars by email. They get a join code, they're in." },
  { num: "02", title: "Plan", desc: "Schedule a session. Pick the court, set the cap, RSVP. Recurring bookings are one tap." },
  { num: "03", title: "Play", desc: "Log the match. Singles, doubles, mixed. Tap winners and scores while you're catching breath." },
  { num: "04", title: "Settle", desc: "Split & settle. The fee splits how you want. Balances net out across the season." },
] as const;

export const STEPS_KICKER =
  "No setup spreadsheet. No Venmo round-up. Just the thing you already do, finally tracked.";

export const DOWNLOAD_NOTE = "Free during beta. iOS 26+.";

/**
 * 02 · The court: the signature scene (court/scene.ts). The first three beats
 * are the three courts the app logs, set out and drawn to their governing
 * bodies' dimensions (court/spec.ts lists the documents: BWF Law 1 and
 * Diagram A, ITF Rule 1 and Appendix X, World Squash 4.01 and 5.00); the last
 * two are the page's own feature copy. "Over three times" is 260.76 m²
 * against 81.74 m²; squash's 62.40 m² is the smallest floor of the three.
 *
 * `em` is each title's advance width in ems (Plus Jakarta Sans 800, uppercase,
 * -0.04em), measured in the browser, which lets GiantTitle fit it in CSS.
 */
export const COURT = {
  label: "The court",
  note: "Three courts, one scale. Every line to regulation.",
  beats: [
    {
      title: "Badminton",
      em: 5.884,
      tab: "Badminton",
      dim: "01 · BADMINTON · 13.40 × 6.10 M · BWF LAW 1",
      lede: "13.40 × 6.10 m. One court for singles and doubles.",
      body: "Set out by its diagonals, 14.723 m each, then plotted to the BWF's Laws line by line: the short service line 1.98 m from the net, the long service line for doubles 0.76 m inside the back. The posts stand on the doubles side lines, 1.55 m tall.",
      tags: ["Singles 5.18 m", "Net 1.524 m", "BWF Law 1"],
    },
    {
      title: "Tennis",
      em: 3.319,
      tab: "Tennis",
      dim: "02 · TENNIS · 23.77 × 10.97 M · ITF RULE 1",
      lede: "23.77 × 10.97 m. Over three times the floor, at the same scale.",
      body: "Set out as the ITF's Appendix X has it: the net's line first, then two tapes pegged on it and pulled taut to 16.18 m and 11.89 m, meeting at each corner. Measured to the outside of the lines, with servicelines 6.40 m either side of the net.",
      tags: ["Singles 8.23 m", "Net 0.914 m", "ITF Rule 1"],
    },
    {
      title: "Squash",
      em: 4.09,
      tab: "Squash",
      dim: "03 · SQUASH · 9.75 × 6.40 M · WORLD SQUASH",
      lede: "9.75 × 6.40 m, and the walls are in play.",
      body: "World Squash's singles court: the short line 4.26 m from the back wall, service boxes 1.60 m square, and lines up the walls. The tin at 0.48 m, the service line at 1.78 m, the front wall line at 4.57 m, falling to 2.13 m at the back.",
      tags: ["Smallest floor", "Four walls", "World Squash"],
    },
    {
      title: "Game on.",
      em: 4.915,
      tab: "The match",
      dim: "04 · TAP A SCORE · ONE PER TEAM",
      lede: FEATURES[1].title,
      body: FEATURES[1].desc,
      tags: ["Singles", "Doubles", "Mixed"],
    },
    {
      title: "Tabs settled.",
      em: 6.854,
      tab: "The split",
      dim: "05 · EQUAL · SHARES · % · CUSTOM",
      lede: FEATURES[2].title,
      body: FEATURES[2].desc,
      tags: ["Equal", "Shares", "%", "Custom"],
    },
  ],
} as const;

export const CONTACT = "nixe.cxt@gmail.com";
