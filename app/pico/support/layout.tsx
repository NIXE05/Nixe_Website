import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Support · Pico",
  description:
    "Help with Pico for iPhone and iPad: how to reach us, Pico Plus (restore, manage, cancel, refunds), your data and backups, Quick Capture and iPad.",
  robots: { index: true, follow: true },
};

export default function PicoSupportLayout({ children }: { children: ReactNode }) {
  return children;
}
