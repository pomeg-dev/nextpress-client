"use client";

import { GoogleTagManager } from "@next/third-parties/google";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { pageview } from "./events";

/**
 * Mounts Google Tag Manager and fires a `pageview` on every client navigation.
 *
 * The id is a prop (the consumer reads it from `nextpress.analytics.gtmId` and
 * passes it in) — never read from env inside the package (design rule 3). With
 * no id the component renders nothing and fires nothing, so a consumer can mount
 * it unconditionally:
 *
 * ```tsx
 * <GTM gtmId={nextpress.analytics.gtmId} />
 * ```
 */
export function GTM({ gtmId }: { gtmId?: string }) {
  const pathname = usePathname();

  // Fire a pageview on path change. Hooks must run unconditionally, so the id
  // guard is inside the effect (and `pageview` itself no-ops without a dataLayer).
  useEffect(() => {
    if (!gtmId) return;
    pageview(pathname);
  }, [pathname, gtmId]);

  if (!gtmId) return null;
  return <GoogleTagManager gtmId={gtmId} />;
}
