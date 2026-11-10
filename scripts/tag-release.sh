#!/usr/bin/env bash
# Tag the package.json version and create its GitHub Release, once it is on the
# registry. Run by the release workflow after `changesets/action`.
#
# Why this exists: changesets/action learns what was published by parsing the
# CLI's output, and it can't parse the changesets v3 (clack-style) output. It
# therefore never sees a publish, so it pushes no tag and creates no Release.
#
# Idempotent: when the tag already exists on origin it does nothing, so it is
# safe on every push to main. Needs GH_TOKEN (gh) and NODE_AUTH_TOKEN (npm view).
set -euo pipefail

name="$(node -p 'require("./package.json").name')"
version="$(node -p 'require("./package.json").version')"
tag="$name@$version"

if git ls-remote --exit-code --tags origin "refs/tags/$tag" >/dev/null; then
  echo "$tag is already tagged."
  exit 0
fi

# Only tag what is really on the registry: a failed publish must not get a tag.
# Retry briefly in case the registry hasn't caught up with a publish seconds ago.
published=""
for _ in 1 2 3 4 5; do
  if npm view "$tag" version >/dev/null 2>&1; then
    published=1
    break
  fi
  sleep 5
done
if [ -z "$published" ]; then
  echo "::error::$tag is not on the registry, so it is not tagged. Did the publish step fail?"
  exit 1
fi

# The release notes are this version's CHANGELOG section, without its heading.
notes="$(awk -v v="$version" '$0 == "## " v { found = 1; next } /^## / { if (found) exit } found' CHANGELOG.md)"

git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
# -f: `changeset publish` may already have made a lightweight tag in this checkout.
git tag -fa "$tag" -m "Release $version"
git push origin "refs/tags/$tag"

gh release create "$tag" --verify-tag --title "nextpress-client $version" --notes "$notes"
echo "Tagged and released $tag."
