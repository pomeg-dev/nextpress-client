// Client-component entry (package subpath `@pomeg-dev/nextpress-client/analytics`).
// Kept separate from the package root so importing a client analytics piece —
// or the optional `@next/third-parties` peer the GTM component needs — never
// pulls server-only code into the browser bundle.

export { GTM } from "./src/analytics/gtm";
export { trackGA4Event, pageview } from "./src/analytics/events";
export { defaultGetPageType } from "./src/analytics/page-type";
