import { pathToFileURL } from "node:url";

const origin = "https://usayd-web-staging.mavvix.com";
const voidElements = new Set("area base br col embed hr img input link meta param source track wbr".split(" "));
const indexDisabled = (html) => /<meta\s+name="robots"\s+content="[^"]*\bnoindex\b[^"]*"\s*\/?>/i.test(html);
// Static regression check for the known server-rendered preview, not a browser or auth test.
function closedLoginPreview(html) {
  const markup = html.replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
  const tokens = markup.matchAll(/<(\/?)([a-z][a-z0-9-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi);
  const getAttribute = (attrs, name) => {
    for (const [, key, double, single, bare] of attrs.matchAll(/([^\s=/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g)) {
      if (key.toLowerCase() === name) return double ?? single ?? bare ?? "";
    }
    return null;
  };
  const ancestors = [];
  const tags = [];
  let notice = false;
  for (const [, closing, tag, attrs] of tokens) {
    const kind = tag.toLowerCase();
    if (closing) {
      const parent = ancestors.findLastIndex((entry) => entry.kind === kind);
      if (parent >= 0) ancestors.length = parent;
      continue;
    }
    tags.push([kind, attrs]);
    const hidden = Boolean(ancestors.at(-1)?.hidden)
      || getAttribute(attrs, "hidden") !== null
      || getAttribute(attrs, "aria-hidden")?.toLowerCase() === "true";
    if (!hidden && kind === "div" && getAttribute(attrs, "role") === "status"
      && (getAttribute(attrs, "class") ?? "").split(/\s+/).includes("login-closed")) notice = true;
    if (!voidElements.has(kind)) ancestors.push({ kind, hidden });
  }
  const hasEditableField = tags.some(([kind, attrs]) => {
    const editable = getAttribute(attrs, "contenteditable")?.toLowerCase();
    return kind === "textarea" || kind === "select"
      || (kind === "input" && getAttribute(attrs, "type")?.toLowerCase() !== "hidden")
      || editable === "" || editable === "true" || editable === "plaintext-only";
  });
  const robots = tags.filter(([kind, attrs]) => kind === "meta"
    && getAttribute(attrs, "name")?.toLowerCase() === "robots");
  const noindex = robots.length > 0 && robots.every(([, attrs]) => {
    const directives = (getAttribute(attrs, "content") ?? "").toLowerCase().split(/[,\s]+/);
    return directives.includes("noindex") && !directives.includes("index");
  });
  return noindex && notice && !hasEditableField;
}

const routes = [
  ["/", "text/html", indexDisabled],
  ["/login", "text/html", closedLoginPreview],
  ["/programs", "text/html", indexDisabled],
  ["/programs/quran-memorization", "text/html", indexDisabled],
  ["/programs/tajweed", "text/html", indexDisabled],
  ["/programs/arabic", "text/html", indexDisabled],
  ["/robots.txt", "text/plain", (s) => /^User-Agent:[ \t]*\*[ \t]*\r?\nDisallow:[ \t]*\/$/i.test(s.trim())],
  ["/sitemap.xml", "application/xml", (s) => /^(?:<\?xml[^?]*\?>\s*)?<urlset\b[^>]*>\s*<\/urlset>$/i.test(s.trim())],
];

export async function verifyStaging({ expectedSha, request = fetch } = {}) {
  if (expectedSha !== undefined && !/^[a-f0-9]{40}$/.test(expectedSha)) {
    throw new Error("Expected a full 40-character commit SHA");
  }
  const results = await Promise.all(routes.map(async ([path, mime, verifyBody]) => {
    try {
      const response = await request(origin + path, {
        redirect: "manual",
        headers: { "Cache-Control": "no-cache" },
        signal: AbortSignal.timeout(10_000),
      });
      if (response.status !== 200) return { path, ok: false, reason: `HTTP ${response.status}` };
      const type = response.headers.get("content-type")?.split(";")[0].toLowerCase().trim();
      if (type !== mime || !verifyBody(await response.text())) return { path, ok: false, reason: "unexpected content" };
      if (expectedSha && mime === "text/html" && response.headers.get("x-usayd-revision") !== expectedSha) {
        return { path, ok: false, reason: "release revision missing or mismatched" };
      }
      return { path, ok: true };
    } catch {
      return { path, ok: false, reason: "request failed" };
    }
  }));
  return results;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    if (args.length !== 0 && (args.length !== 2 || args[0] !== "--expected-sha")) {
      throw new Error("Usage: node scripts/verify-staging.mjs [--expected-sha FULL_COMMIT_SHA]");
    }
    const results = await verifyStaging({ expectedSha: args[1] });
    for (const { path, ok, reason } of results) console.log(ok ? `PASS ${path}` : `FAIL ${path}: ${reason}`);
    if (!args.length) console.log("Smoke only. Deployed revision was not verified.");
    if (!results.every(({ ok }) => ok)) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
