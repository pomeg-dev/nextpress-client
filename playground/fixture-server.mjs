// A stand-in WordPress for the playground: serves the nextpress REST endpoints
// and Yoast sitemaps from fixtures/wp. Shapes are trimmed copies of real
// responses from a nextpress WordPress.
//
//   node fixture-server.mjs            (port 4010, or FIXTURE_PORT)
//
// The router mirrors WordPress: an unknown path is a 200 with `{"404": true}`.
// The path `outage` answers 503, to check the frontend never caches a WordPress
// failure as a 404.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "wp");
const port = Number(process.env.FIXTURE_PORT || 4010);

async function fixture(name) {
  try {
    return await readFile(path.join(root, name), "utf8");
  } catch {
    return null;
  }
}

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "Content-Type": type });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
  const p = url.pathname;
  const api = "/wp-json/nextpress";

  if (p === `${api}/router` || p.startsWith(`${api}/router/`)) {
    const slug = p.slice(`${api}/router`.length).replace(/^\/+|\/+$/g, "") || "home";
    if (slug === "outage") return send(res, 503, { code: "outage" });
    // Path segments map to a flat file name: a/b → a--b.json.
    const body = /^[a-z0-9/-]+$/.test(slug) ? await fixture(`router/${slug.replace(/\//g, "--")}.json`) : null;
    return send(res, 200, body ?? { 404: true });
  }

  if (p === `${api}/settings`) {
    const all = JSON.parse((await fixture("settings.json")) ?? "{}");
    const keys = url.searchParams.get("keys");
    if (!keys) return send(res, 200, all);
    return send(res, 200, Object.fromEntries(keys.split(",").map((k) => [k, all[k] ?? false])));
  }

  if (p === `${api}/posts`) return send(res, 200, (await fixture("posts.json")) ?? []);
  if (p === `${api}/block_theme`) return send(res, 200, (await fixture("block_theme.json")) ?? []);
  if (p === `${api}/menus` || p.startsWith(`${api}/menus/`)) return send(res, 200, []);
  if (p === `${api}/default-template`) return send(res, 200, {});

  if (/^\/[a-z0-9_-]+\.xml$/.test(p)) {
    const xml = await fixture(p.slice(1));
    if (xml) return send(res, 200, xml, "application/xml; charset=UTF-8");
  }

  send(res, 404, { code: "rest_no_route" });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`[fixtures] WordPress fixtures on http://127.0.0.1:${port}`);
});
