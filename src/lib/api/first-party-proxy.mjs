// First-party same-origin API/CSRF proxy for Usayd Web (USYD-814).
// Always targets the fixed server-configured upstream origin; never from request headers/params.
const DEFAULT_UPSTREAM = "https://usayd-api-staging.mavvix.com";
const ALLOWED_REQ_HEADERS = [
  "accept",
  "accept-language",
  "content-type",
  "cookie",
  "x-xsrf-token",
  "idempotency-key",
  "x-audit-reason",
  "origin",
  "referer",
];
const ALLOWED_RES_HEADERS = [
  "content-type",
  "content-language",
  "x-usayd-revision",
  "x-trace-id",
  "idempotent-replayed",
];
const MAX_REQUEST_BYTES = 1024 * 1024;
const NO_STORE = "no-store";

const fail = (status) =>
  new Response(
    JSON.stringify({ type: "about:blank", title: "Proxy error", status }),
    { status, headers: { "Content-Type": "application/problem+json", "Cache-Control": NO_STORE } },
  );

export function resolveUpstreamOrigin(envValue) {
  const raw = (envValue ?? DEFAULT_UPSTREAM).trim();
  const u = new URL(raw);
  const isLoopback = ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
  if ((u.protocol !== "https:" && !(u.protocol === "http:" && isLoopback)) || u.username || u.password || u.search || u.hash || (u.pathname && u.pathname !== "/")) {
    throw new Error("Invalid USAYD_API_UPSTREAM_ORIGIN");
  }
  return u.origin;
}

export function buildUpstreamUrl(upstreamOrigin, pathname, search = "") {
  if (typeof pathname !== "string" || (!pathname.startsWith("/api/v1/") && pathname !== "/sanctum/csrf-cookie")) {
    throw new Error("Disallowed proxy path");
  }
  if (pathname.includes("..") || pathname.includes("\\") || /[\u0000-\u001f]/.test(pathname)) {
    throw new Error("Invalid proxy path");
  }
  return `${upstreamOrigin}${pathname}${search}`;
}

export async function proxyFirstPartyRequest(request, pathname, opts = {}) {
  let upstreamOrigin;
  try {
    upstreamOrigin = resolveUpstreamOrigin(opts.upstreamOrigin ?? process.env.USAYD_API_UPSTREAM_ORIGIN);
  } catch {
    return fail(500);
  }

  let targetUrl;
  try {
    const incomingUrl = new URL(request.url);
    targetUrl = buildUpstreamUrl(upstreamOrigin, pathname, incomingUrl.search);
  } catch {
    return fail(404);
  }

  const headers = new Headers();
  for (const name of ALLOWED_REQ_HEADERS) {
    const val = request.headers.get(name);
    if (val !== null) headers.set(name, val);
  }

  let body;
  if (!["GET", "HEAD"].includes(request.method)) {
    const buf = new Uint8Array(await request.arrayBuffer());
    if (buf.byteLength > MAX_REQUEST_BYTES) return fail(413);
    body = buf.byteLength > 0 ? buf : undefined;
  }

  const fetcher = opts.fetcher ?? fetch;
  try {
    const upstream = await fetcher(targetUrl, {
      method: request.method,
      headers,
      body,
      cache: NO_STORE,
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });

    // Reject upstream redirects so cookies/credentials are never bounced elsewhere.
    if (upstream.status >= 300 && upstream.status < 400) {
      return fail(502);
    }

    const out = new Headers({ "Cache-Control": NO_STORE });
    for (const name of ALLOWED_RES_HEADERS) {
      const val = upstream.headers.get(name);
      if (val !== null) out.set(name, val);
    }

    const setCookies = typeof upstream.headers.getSetCookie === "function" ? upstream.headers.getSetCookie() : [];
    for (const c of setCookies) out.append("Set-Cookie", c);

    const payload = upstream.status === 204 ? null : await upstream.arrayBuffer();
    return new Response(payload, { status: upstream.status, headers: out });
  } catch {
    return fail(502);
  }
}
