// USYD-814: isolated staging ingress candidate; deliberately not mounted by any route.
// The fixed upstream and origins are not accepted from request parameters or headers.
const WEB = "https://usayd-web-staging.mavvix.com";
const API = "https://usayd-api-staging.mavvix.com";
const ALLOWED = new Map([
  ["/sanctum/csrf-cookie", "GET"],
  ["/api/v1/me", "GET"],
  ["/api/v1/auth/login", "POST"],
  ["/api/v1/auth/logout", "POST"],
]);
const COOKIES = new Set(["XSRF-TOKEN", "usayd_staging_session"]);
const MAX_REQUEST = 24 * 1024;
const MAX_RESPONSE = 64 * 1024;
const NO_STORE = "no-store";
const fail = (status) => new Response(null, {status, headers: {"Cache-Control": NO_STORE}});

function validReferer(value) {
  if (value === null) return true;
  try { return new URL(value).origin === WEB; } catch { return false; }
}

async function bounded(stream, max) {
  if (!stream) return new Uint8Array();
  const reader = stream.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel();
        throw new Error("Body limit");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

// Only the two staging cookies are forwarded; unrelated preference cookies and
// arbitrary incoming authorization/routing headers are never propagated.
function sessionCookies(header) {
  const seen = new Set();
  const parts = [];
  for (const item of (header ?? "").split(";")) {
    const pair = item.trim();
    const eq = pair.indexOf("=");
    const name = eq < 0 ? pair : pair.slice(0, eq);
    if (!COOKIES.has(name)) continue;
    if (eq < 1 || seen.has(name) || !/^[\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]*$/.test(pair.slice(eq + 1))) {
      throw new Error("Ambiguous session cookie");
    }
    seen.add(name);
    parts.push(pair);
  }
  return parts.join("; ");
}

// Never strip/rewrite Domain: reject any upstream cookie that is not explicitly
// host-only and correctly scoped. An old broad-domain cookie must be retired
// through separately reviewed staging configuration before mounting.
function responseCookies(headers) {
  if (!headers.has("set-cookie")) return [];
  if (typeof headers.getSetCookie !== "function") throw new Error("Missing multi-cookie support");
  const seen = new Set();
  const lines = headers.getSetCookie();
  if (!lines.length) throw new Error("Missing cookie line");
  for (const line of lines) {
    const [pair, ...attributes] = line.split(";").map((s) => s.trim());
    const equal = pair.indexOf("=");
    const name = pair.slice(0, equal);
    if (equal < 1 || !COOKIES.has(name) || seen.has(name)
      || !/^[\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]*$/.test(pair.slice(equal + 1))) throw new Error("Unexpected cookie");
    seen.add(name);
    const attrs = new Map();
    for (const attribute of attributes) {
      const i = attribute.indexOf("=");
      const key = (i < 0 ? attribute : attribute.slice(0, i)).toLowerCase();
      const value = i < 0 ? "" : attribute.slice(i + 1);
      if (!["path", "secure", "httponly", "samesite", "expires", "max-age"].includes(key)
        || attrs.has(key)) throw new Error("Unexpected cookie scope");
      attrs.set(key, value);
    }
    if (attrs.get("path") !== "/" || attrs.get("secure") !== ""
      || !["lax", "strict"].includes(attrs.get("samesite")?.toLowerCase())
      || (name === "usayd_staging_session" ? attrs.get("httponly") !== "" : attrs.has("httponly"))) {
      throw new Error("Unsafe cookie attributes");
    }
  }
  return lines;
}

/**
 * Candidate Request -> Response boundary. No route registration or deployment.
 * A future reviewed staging-only route may call this with its original public
 * request URL; upstream TLS remains verified by the platform fetch transport.
 */
export async function stagingSessionIngress(request, fetchUpstream = fetch) {
  const url = new URL(request.url);
  const expectedMethod = ALLOWED.get(url.pathname);
  if (url.origin !== WEB || request.url !== WEB + url.pathname || !expectedMethod) return fail(404);
  if (request.method !== expectedMethod) return fail(405);
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if ((origin !== null && origin !== WEB) || (expectedMethod === "POST" && origin !== WEB)
    || (site !== null && site !== "same-origin") || !validReferer(request.headers.get("referer"))
    || request.headers.has("authorization")) return fail(403);
  // Require CSRF token before forwarding a mutation. Laravel still verifies it
  // against the real cookie/session; never infer authentication at this layer.
  const token = request.headers.get("x-xsrf-token");
  if (expectedMethod === "POST" && (!token || token.length > 8192 || !/^[!-~]+$/.test(token) || token.includes(";"))) return fail(419);
  let cookie;
  let body;
  try { cookie = sessionCookies(request.headers.get("cookie")); } catch { return fail(400); }
  if (expectedMethod === "POST") {
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return fail(415);
    try { body = await bounded(request.body, MAX_REQUEST); } catch { return fail(413); }
  }
  const headers = new Headers({Accept: "application/json", Origin: WEB, "Cache-Control": NO_STORE});
  const lang = request.headers.get("accept-language");
  if (lang === "ar" || lang === "en") headers.set("Accept-Language", lang);
  if (cookie) headers.set("Cookie", cookie);
  if (expectedMethod === "POST") {
    headers.set("Content-Type", "application/json");
    headers.set("X-XSRF-TOKEN", token);
  }
  try {
    const result = await fetchUpstream(API + url.pathname, {
      method: expectedMethod, headers, body, cache: NO_STORE, redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    if (result.status < 200 || (result.status >= 300 && result.status < 400)
      || result.status > 599 || (result.status >= 200 && result.status < 300
      && result.status !== (url.pathname === "/sanctum/csrf-cookie" ? 204 : 200))) return fail(502);
    const outgoing = new Headers({"Cache-Control": NO_STORE});
    const media = result.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (result.status !== 204 && media !== (result.status >= 400 ? "application/problem+json" : "application/json")) return fail(502);
    if (media) outgoing.set("Content-Type", media);
    const language = result.headers.get("content-language");
    if (language === "ar" || language === "en") outgoing.set("Content-Language", language);
    const cookies = responseCookies(result.headers);
    if (result.status === 204 && cookies.length !== 2) return fail(502);
    for (const line of cookies) outgoing.append("Set-Cookie", line);
    const bytes = await bounded(result.body, MAX_RESPONSE);
    if (result.status === 204 && bytes.byteLength) return fail(502);
    return new Response(result.status === 204 ? null : bytes, {status: result.status, headers: outgoing});
  } catch { return fail(502); }
}
