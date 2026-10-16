import type { Viewport } from "next";

import { RegiaPage } from "./_components/RegiaPage";

/**
 * /regia opens on Regia's night (--th-night, app/globals.css), so the
 * browser's chrome takes that rather than the paper the layout gives every
 * other Regia page. The page itself is a client component; this file exists
 * so the route can say so.
 */
export const viewport: Viewport = { themeColor: "#161513" };

export default function Page() {
  return <RegiaPage />;
}
