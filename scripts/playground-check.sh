#!/usr/bin/env bash
# Build the playground against the *packed* package and smoke-test it.
#
# Typecheck passing is not proof the package works for a consumer: the published
# tarball (the `files` list), a real node_modules install (bins, transpilation)
# and `next build` each broke in ways tsc could not see. This runs all three:
#
#   1. `npm pack` the package, exactly as it would publish;
#   2. copy playground/ to a directory outside this repo and install that
#      tarball into it (not a symlink). Outside, because inside the repo Node
#      and TypeScript resolve anything missing from the repo's own
#      node_modules, which hides a missing dependency (it hid @types/pako);
#   3. gen-registry, then `next build` and `next start` against the fixture
#      WordPress in playground/fixture-server.mjs;
#   4. curl the routes and assert on status and rendered content.
#
# Usage (repo root): npm run playground
# PLAYGROUND_DIR sets the build directory (default: $TMPDIR/nextpress-playground).
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="${TMPDIR:-/tmp}"
pg="${PLAYGROUND_DIR:-${tmp%/}/nextpress-playground}"
fixture_port="${FIXTURE_PORT:-4010}"
app_port="${PLAYGROUND_PORT:-4011}"
api_url="http://127.0.0.1:$fixture_port"
app_url="http://127.0.0.1:$app_port"

step() { printf '\n==> %s\n' "$*"; }

# A server already on either port would answer the smoke test with stale output.
for port in "$fixture_port" "$app_port"; do
  if curl -s -o /dev/null --max-time 1 "http://127.0.0.1:$port"; then
    echo "Port $port is already in use. Stop whatever is on it, or set FIXTURE_PORT / PLAYGROUND_PORT."
    exit 1
  fi
done

# Job control puts each background server in its own process group, so cleanup
# can stop the whole group: `next start` forks a child server that would
# otherwise outlive its parent.
set -m
pids=()
cleanup() {
  for pid in "${pids[@]:-}"; do
    [ -n "$pid" ] && kill -- "-$pid" 2>/dev/null || true
  done
}
trap cleanup EXIT

step "Copy playground to $pg"
mkdir -p "$pg"
# Keep node_modules between runs (npm ci below reinstalls it anyway).
rsync -a --delete --exclude node_modules --exclude .next --exclude .pack "$root/playground/" "$pg/"

step "Pack the package"
rm -rf "$pg/.pack"
mkdir -p "$pg/.pack"
(cd "$root" && npm pack --silent --pack-destination "$pg/.pack" >/dev/null)
tarball="$(ls "$pg"/.pack/*.tgz)"
echo "$(basename "$tarball")"

step "Install playground deps and the packed tarball"
cd "$pg"
npm ci --no-audit --no-fund
npm install --no-save --no-audit --no-fund "$tarball"

step "Generate the block registry"
npm run --silent gen:registry

step "Start fixture WordPress on :$fixture_port"
FIXTURE_PORT="$fixture_port" node fixture-server.mjs &
pids+=($!)
for _ in $(seq 1 50); do
  curl -sf "$api_url/wp-json/nextpress/block_theme" >/dev/null && break
  sleep 0.1
done

# Test-only values for the fixture site. Nothing here is a real secret.
export NEXT_PUBLIC_API_URL="$api_url"
export NEXTPRESS_CLIENT_SECRET="playground-only-not-a-secret"
export NEXT_TELEMETRY_DISABLED=1

step "next build"
rm -rf .next
npx next build

step "next start on :$app_port"
npx next start -p "$app_port" >"$pg/.pack/next-start.log" 2>&1 &
pids+=($!)
for _ in $(seq 1 100); do
  curl -s -o /dev/null "$app_url/robots.txt" && break
  sleep 0.2
done

step "Smoke test"
failures=0
body="$pg/.pack/body"

# check <path> <expected status> [substring...]
check() {
  local path="$1" want="$2"
  shift 2
  local got
  got="$(curl -s -o "$body" -w '%{http_code}' "$app_url$path")"
  if [ "$got" != "$want" ]; then
    echo "FAIL $path: status $got, want $want"
    failures=$((failures + 1))
    return
  fi
  local s
  for s in "$@"; do
    if ! grep -qF -- "$s" "$body"; then
      echo "FAIL $path: missing \"$s\""
      failures=$((failures + 1))
      return
    fi
  done
  echo "ok   $path ($got)"
}

# check_absent <path> <substring>: the page's markup must not contain it.
# Inline scripts are ignored: they carry the RSC payload, where client blocks'
# props (e.g. `data.current_post`) legitimately hold raw WordPress values.
check_absent() {
  curl -s "$app_url$1" | perl -0pe 's/<script\b.*?<\/script>//gs' > "$body"
  if grep -qF -- "$2" "$body"; then
    echo "FAIL $1: should not contain \"$2\""
    failures=$((failures + 1))
  else
    echo "ok   $1 (no \"$2\")"
  fi
}

# check_redirect <path> <expected status> <expected Location>
check_redirect() {
  local got
  got="$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "$app_url$1")"
  if [ "$got" != "$2 $3" ]; then
    echo "FAIL $1: got \"$got\", want \"$2 $3\""
    failures=$((failures + 1))
  else
    echo "ok   $1 ($2 -> $3)"
  fi
}

check / 200 \
  "Playground home" \
  'href="/about"' \
  "Hello from the demo theme block" \
  "Inner block rendered by the theme block." \
  "Fallback rendered unknown block HTML" \
  "Current post: <!-- -->Home" \
  '<link rel="canonical" href="https://playground.example"/>' \
  '<meta property="og:url" content="https://playground.example"/>' \
  '"@id":"https://playground.example/"'
check_absent / "127.0.0.1:$fixture_port"
# Theme blocks render on the server. A client component importing the config
# instance must not drag them (and their dependencies) into the browser bundle.
if grep -rqF -e "Current post: " -e "Quote override: " "$pg/.next/static"; then
  echo "FAIL client bundle contains block code (demo hello block or core/quote override)"
  failures=$((failures + 1))
else
  echo "ok   client bundle has no theme-block or override code"
fi
# "use client" theme blocks do ship, but with the routes that render them. If a
# non-rendering entry (root layout, robots, icon) reaches the registry, Next puts
# them in a chunk every route loads: the layout's, or main-app's.
if grep -lF "slider-dependency-marker" "$pg"/.next/static/chunks/app/layout-*.js \
  "$pg"/.next/static/chunks/main-app-*.js >/dev/null 2>&1; then
  echo "FAIL a client theme block's dependency is in a chunk every route loads"
  failures=$((failures + 1))
elif ! grep -rqF "slider-dependency-marker" "$pg/.next/static"; then
  echo "FAIL the client theme block's dependency is missing from the client bundle"
  failures=$((failures + 1))
else
  echo "ok   client theme block ships with its route, not the root layout"
fi
# trailingSlash: false strips the slash from canonical, og:url and hreflang;
# Polylang translations become hreflang alternates; wrapContent wraps the body;
# config.coreBlocks sets the group-background and columns-gap spacing.
check /about 200 \
  "About page inside a core group." \
  '<link rel="canonical" href="https://playground.example/about"/>' \
  '<meta property="og:url" content="https://playground.example/about"/>' \
  'hrefLang="fr" href="https://playground.example/fr/a-propos"/>' \
  '<div data-gate="open">' \
  '<div class="container py-4">' \
  'style="gap:3rem"' \
  'justify-center' \
  'hrefLang="en-GB" href="https://playground.example/about"/>' \
  'hrefLang="x-default" href="https://playground.example/about"/>'
# Polylang slugs map to hreflang codes: `eu` must not reach hreflang (it's
# Basque), and a language mapped to `false` is left out entirely.
check_absent /about 'hrefLang="eu"'
check_absent /about 'href="https://playground.example/eu/about"'
# A page's language picks its before_content_<lang> and reaches every block.
check /fr/a-propos 200 \
  "Contenu avant la page, en français." \
  'data-language="fr"' \
  "Bonjour depuis le bloc de thème"
# A Yoast redirect goes straight to the slashless URL (no second 308 hop).
check_redirect /old-about 308 "https://playground.example/about"
check /no-such-page 404
# A WordPress failure is a server error, never a cached 404.
check /outage 500
check /robots.txt 200 "Sitemap: https://playground.example/sitemap.xml"
check /sitemap.xml 200 "<loc>https://playground.example/page-sitemap.xml</loc>"
check /api/sitemap-proxy/page-sitemap.xml 200 "<loc>https://playground.example/about/</loc>"
# Revalidate refuses a request without the secret header.
check "/api/revalidate?path=/" 401
check "/page-preview?post=1&np_token=bogus" 200
check /page-preview/health 200

if [ "$failures" -gt 0 ]; then
  echo
  echo "$failures check(s) failed. next start log:"
  tail -n 50 "$pg/.pack/next-start.log"
  exit 1
fi
echo
echo "Playground OK"
