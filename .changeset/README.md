# Changesets

This folder holds [changesets](https://github.com/changesets/changesets): one
Markdown file per unreleased change, describing the bump (`major`/`minor`/`patch`)
and a human-readable summary that lands in `CHANGELOG.md`.

## Adding a change

```bash
npx changeset
```

Pick the bump type and write a sentence or two. For a breaking change use
`major` and include a migration note in the summary (consumers upgrade through
bot PRs, so the note is what they read).

## How a release happens

On merge to `main`, the release workflow (`.github/workflows/release.yml`) runs
`changeset version` (which consumes the changesets, bumps `package.json`, and
rewrites `CHANGELOG.md`) and opens a "Version Packages" PR. Merging that PR
publishes to GitHub Packages via `changeset publish`. Nothing is pushed into
consumers automatically.

See the Releases section of `CLAUDE.md`.
