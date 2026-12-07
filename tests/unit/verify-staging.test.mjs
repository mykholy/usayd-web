import assert from "node:assert/strict";
import test from "node:test";
import { verifyStaging } from "../../scripts/verify-staging.mjs";

const sha = "a".repeat(40);
const pages = {
  "/": ["text/html", '<meta name="robots" content="noindex, nofollow"/>'],
  "/programs": ["text/html", '<meta name="robots" content="noindex, nofollow"/>'],
  "/programs/quran-memorization": ["text/html", '<meta name="robots" content="noindex, nofollow"/>'],
  "/programs/tajweed": ["text/html", '<meta name="robots" content="noindex, nofollow"/>'],
  "/programs/arabic": ["text/html", '<meta name="robots" content="noindex, nofollow"/>'],
  "/robots.txt": ["text/plain", "User-Agent: *\nDisallow: /\n"],
  "/sitemap.xml": ["application/xml", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>'],
};
const fixture = ({ override = {}, revision = sha } = {}) => async (url, options) => {
  const { pathname, origin } = new URL(url);
  assert.equal(origin, "https://usayd-web-staging.mavvix.com");
  assert.equal(options.redirect, "manual");
  const [type, body, status = 200] = override[pathname] ?? pages[pathname];
  const headers = { "content-type": type };
  if (revision && type === "text/html") headers["x-usayd-revision"] = revision;
  return new Response(body, { headers, status });
};

test("staging smoke checks seven fixed routes without claiming a release", async () => {
  const results = await verifyStaging({ request: fixture({ revision: null }) });
  assert.equal(results.length, 7);
  assert.ok(results.every(r => r.ok));
});
test("strict mode verifies all five HTML revisions, rejects absent or wrong revision", async () => {
  const good = await verifyStaging({ expectedSha: sha, request: fixture() });
  assert.ok(good.every(r => r.ok));
  for (const revision of [null, "b".repeat(40)]) {
    const results = await verifyStaging({ expectedSha: sha, request: fixture({ revision }) });
    assert.deepEqual(results.filter(r => !r.ok).map(r => r.path), ["/", "/programs", "/programs/quran-memorization", "/programs/tajweed", "/programs/arabic"]);
  }
  await assert.rejects(verifyStaging({ expectedSha: "main", request: fixture() }), /40-character/);
});
test("wrong status, indexable pages and crawler exposure fail closed", async () => {
  const results = await verifyStaging({ request: fixture({ override: {
    "/": ["text/html", "", 302],
    "/programs": ["text/html", '<meta name="robots" content="index, follow"/>'],
    "/programs/quran-memorization": ["text/html", "", 404],
    "/programs/tajweed": ["text/html", '<meta name="robots" content="index, follow"/>'],
    "/programs/arabic": ["text/plain", "invalid MIME"],
    "/robots.txt": ["text/plain", "User-Agent: *\nDisallow: /\nAllow: /programs\n"],
    "/sitemap.xml": ["application/xml", "<urlset><url/></urlset>"],
  } }) });
  assert.ok(results.every(r => !r.ok));
});
