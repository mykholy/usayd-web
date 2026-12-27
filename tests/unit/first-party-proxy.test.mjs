import test from "node:test";
import assert from "node:assert/strict";
import { buildUpstreamUrl, proxyFirstPartyRequest, resolveUpstreamOrigin } from "../../src/lib/api/first-party-proxy.mjs";

test("resolveUpstreamOrigin accepts https or loopback http and rejects unsafe origins", () => {
  assert.equal(resolveUpstreamOrigin("https://usayd-api-staging.mavvix.com"), "https://usayd-api-staging.mavvix.com");
  assert.equal(resolveUpstreamOrigin("http://127.0.0.1:8000"), "http://127.0.0.1:8000");
  assert.throws(() => resolveUpstreamOrigin("http://example.com"));
  assert.throws(() => resolveUpstreamOrigin("https://user:pass@example.com"));
  assert.throws(() => resolveUpstreamOrigin("https://example.com/subpath"));
});

test("buildUpstreamUrl enforces allowed paths and rejects traversal", () => {
  assert.equal(buildUpstreamUrl("https://api.example.com", "/sanctum/csrf-cookie"), "https://api.example.com/sanctum/csrf-cookie");
  assert.equal(buildUpstreamUrl("https://api.example.com", "/api/v1/public/markets", "?locale=ar"), "https://api.example.com/api/v1/public/markets?locale=ar");
  assert.throws(() => buildUpstreamUrl("https://api.example.com", "/api/v1/../admin"));
  assert.throws(() => buildUpstreamUrl("https://api.example.com", "/evil"));
});

test("proxyFirstPartyRequest allowlists headers, preserves Set-Cookie, disables caching, and rejects redirects", async () => {
  let seenHeaders;
  const okRes = await proxyFirstPartyRequest(
    new Request("https://usayd-web-staging.mavvix.com/sanctum/csrf-cookie", {
      headers: {
        cookie: "XSRF-TOKEN=abc",
        "x-forwarded-host": "evil.example",
        authorization: "Bearer should-not-forward",
        "accept-language": "ar",
      },
    }),
    "/sanctum/csrf-cookie",
    {
      upstreamOrigin: "https://usayd-api-staging.mavvix.com",
      fetcher: async (_url, init) => {
        seenHeaders = init.headers;
        const h = new Headers({ "x-usayd-revision": "a".repeat(40) });
        h.append("Set-Cookie", "XSRF-TOKEN=1; Path=/; Secure; SameSite=Lax");
        h.append("Set-Cookie", "usayd_staging_session=2; Path=/; Secure; HttpOnly; SameSite=Lax");
        return new Response(null, { status: 204, headers: h });
      },
    },
  );
  assert.equal(okRes.status, 204);
  assert.equal(okRes.headers.get("cache-control"), "no-store");
  assert.equal(okRes.headers.get("x-usayd-revision"), "a".repeat(40));
  assert.equal(okRes.headers.getSetCookie().length, 2);
  assert.equal(seenHeaders.get("x-forwarded-host"), null);
  assert.equal(seenHeaders.get("authorization"), null);
  assert.equal(seenHeaders.get("accept-language"), "ar");

  const redirRes = await proxyFirstPartyRequest(
    new Request("https://usayd-web-staging.mavvix.com/api/v1/me"),
    "/api/v1/me",
    {
      upstreamOrigin: "https://usayd-api-staging.mavvix.com",
      fetcher: async () => new Response(null, { status: 302, headers: { location: "https://evil.example" } }),
    },
  );
  assert.equal(redirRes.status, 502);
});
