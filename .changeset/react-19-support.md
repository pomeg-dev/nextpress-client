---
"@pomeg-dev/nextpress-client": minor
---

Support React 19 (alongside React 18). Verified against the mission2025 pilot
on `next@15.5` + `react@19.1`.

- **Peer range widened** to `react`/`react-dom` `^18.2 || ^19`.
- **Async block renderer typed for React 19.** `BlockRenderer` (an async Server
  Component) was typed as `React.FC`, whose return type excludes `Promise` under
  `@types/react` 19. It is now a plain async function with an explicit
  `Promise<ReactElement | null>` return; a thin `FC` alias is used at the JSX
  call site, since async components still aren't assignable to the JSX element
  type under either `@types/react` 18 or 19. No runtime change.

React 19 resolves the RSC `react-server` condition mismatch that blocked the
pilot build under React 18: `react/jsx-runtime` has no `react-server` export
condition in 18.x, so the block parser's JSX crashed (`ReactCurrentOwner`) when
pulled into route-handler/metadata (`react-server`) bundles. React 19's
`jsx-runtime` is `react-server`-aware.
