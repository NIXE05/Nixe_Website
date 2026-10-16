import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Privacy Policy · Courtsy",
  description:
    "How Courtsy (by NIXE Labs) collects, uses, and shares your information. GDPR / CCPA / DPDP compliant.",
  robots: { index: true, follow: true },
};

/** The policy opens on paper: the browser chrome takes Courtsy's paper
 *  (--th-paper, app/globals.css) rather than the product page's night. */
export const viewport: Viewport = { themeColor: "#F2F2F7" };

export default function CourtsyPrivacyLayout({ children }: { children: ReactNode }) {
  return children;
}
