import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Privacy Policy · Pico",
  description:
    "How Pico (by NIXE Labs) handles your information. No account and no servers of ours: your books stay on your device and sync through your own iCloud. GDPR / CCPA / DPDP aligned.",
  robots: { index: true, follow: true },
  // Without this the page inherits /pico's card, which describes the product, not this policy.
  twitter: {
    card: "summary_large_image",
    title: "Privacy Policy · Pico",
    description:
      "How Pico, personal finance for iPhone and iPad by NIXE Labs, handles your information. No account, no analytics and no servers of ours.",
  },
};

export default function PicoPrivacyLayout({ children }: { children: ReactNode }) {
  return children;
}
