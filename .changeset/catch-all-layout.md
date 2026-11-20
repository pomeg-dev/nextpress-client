---
"@pomeg-dev/nextpress-client": minor
---

Catch-all page:

- An empty `template.sidebar_content` (`[]`) no longer counts as a sidebar, so posts stop rendering an empty `<aside>` and a narrowed `<main>`.
- New opt-in `templateBeforeInMain` renders the template's own before-content (post hero/h1) first inside `<main>`; the settings header and site-wide blocks stay outside. `renderMain` and `renderContent` now receive `leadContent` (always `[]` unless the option is on). Planned to become the default in the next major.
- `generateStaticParams` now reads `full_path` from `getPosts({ slug_only: true })` (falling back to `slug.full_path`), so pages are actually prerendered.
