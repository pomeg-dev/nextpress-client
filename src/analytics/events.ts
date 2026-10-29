// dataLayer push helpers. These run in the browser (the consumer calls them from
// client components / event handlers), so each one guards SSR and a missing
// dataLayer and no-ops rather than throwing. No logging — the boilerplate's
// `ga4.ts` logged every event and every miss to the console (RECONCILIATION §1);
// that noise is gone.

// Local cast instead of a global `Window` augmentation, so the package never
// collides with a consumer's own `dataLayer` typing.
type DataLayerWindow = Window & { dataLayer?: Record<string, any>[] };

function getDataLayer(): Record<string, any>[] | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as DataLayerWindow).dataLayer;
}

/**
 * Push a named GA4/GTM event onto the dataLayer. No-ops before GTM has loaded
 * or during SSR.
 */
export function trackGA4Event(eventName: string, eventParams?: Record<string, any>): void {
  const dataLayer = getDataLayer();
  if (!dataLayer) return;
  dataLayer.push({ event: eventName, ...eventParams });
}

/** Push a `pageview` event for a URL. No-ops before GTM has loaded or during SSR. */
export function pageview(url: string): void {
  const dataLayer = getDataLayer();
  if (!dataLayer) return;
  dataLayer.push({ event: "pageview", page: url });
}
