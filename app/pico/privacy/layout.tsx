import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Privacy Policy · Pico",
  description:
    "How Pico (by NIXE Labs) handles your information. No account and no servers of ours: your books stay on your device and sync through your own iCloud. GDPR / CCPA / DPDP aligned.",
  robots: { index: true, follow: true },
};

export default function PicoPrivacyLayout({ children }: { children: ReactNode }) {
  return children;
}
