---
"@pomeg-dev/nextpress-client": minor
---

Add a catch-all page factory so the consumer's `app/[[...slug]]/page.tsx` stops
being ~280 lines of near-identical boilerplate copied between projects.

`nextpress.page.createCatchAllPage({ … })` returns `{ Page, generateMetadata,
generateStaticParams }`. It owns the shared logic — slug guards, settings fetch,
coming-soon redirect, taxonomy-page detection, post/draft resolution, Yoast
redirects, the 404 gate, JSON-LD schema URL rewriting, before/after/sidebar
template wrapping, and the full Yoast→`Metadata` mapping. The per-client bits are
slots: `renderTaxPage` (the brand archive component), `comingSoonPath`,
`skipSlugs` and `renderContent` (a sensible default is provided).

- Mirrors the handler pattern: the consumer page file becomes ~15 lines of
  wiring, and it is **opt-in** — a genuinely bespoke page keeps its own file
  (design rule 1 holds; the consumer still owns `app/`).
- The canonical / `metadataBase` / OG-url rewrites now use `ctx.apiUrl`, so the
  consumer no longer reads `process.env.NEXT_PUBLIC_API_URL` in its page file.
  `frontendUrl` resolves `config.frontendUrl ?? settings.frontend_url`.
- `buildMetadata` is also exported standalone for consumers that only want the
  Yoast mapping.

Adds `html-entities` as a dependency (used to decode Yoast titles).
