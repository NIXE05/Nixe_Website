import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Pico · A calm, precise home for your money",
  description:
    "Pico is a personal finance app for iPhone. Log a spend by voice, from Apple Pay or from your bank's text. Accounts, budgets, bills, savings, trips, investments and net worth, with no account to create, no analytics, and no servers of ours. By NIXE.",
  openGraph: {
    title: "Pico · A calm, precise home for your money",
    description:
      "Every account in one wallet, entries logged by voice, Apple Pay or a bank text, budgets that show their pace, trips drawn on a globe, and a net worth that never invents a flat past. No account to create and no servers of ours: your books stay on your device and sync through your own iCloud.",
    url: "https://nixe.in/pico",
    siteName: "Pico · NIXE",
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pico · A calm, precise home for your money",
    description:
      "Personal finance for iPhone. No account, no analytics, no servers of ours. By NIXE.",
  },
};

export default function PicoLayout({ children }: { children: ReactNode }) {
  return children;
}
