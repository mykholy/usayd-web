import assert from "node:assert/strict";
import test from "node:test";
import { verifyStaging } from "../../scripts/verify-staging.mjs";

const sha = "a".repeat(40);
const closedLogin = `<meta name="robots" content="noindex, nofollow"/>
<h1 id="login-title">Sign in</h1><div class="login-closed" role="status">Unavailable</div>
<form><input type="hidden" name="$ACTION_ID_example"></form>`;
const pages = {
  "/login": ["text/html", closedLogin],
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

test("staging smoke checks eight fixed routes without claiming a release", async () => {
  const results = await verifyStaging({ request: fixture({ revision: null }) });
  assert.equal(results.length, 8);
  assert.ok(results.every(r => r.ok));
});
test("strict mode verifies all six HTML revisions, rejects absent or wrong revision", async () => {
  const good = await verifyStaging({ expectedSha: sha, request: fixture() });
  assert.ok(good.every(r => r.ok));
  for (const revision of [null, "b".repeat(40)]) {
    const results = await verifyStaging({ expectedSha: sha, request: fixture({ revision }) });
    assert.deepEqual(results.filter(r => !r.ok).map(r => r.path), ["/", "/login", "/programs", "/programs/quran-memorization", "/programs/tajweed", "/programs/arabic"]);
  }
  await assert.rejects(verifyStaging({ expectedSha: "main", request: fixture() }), /40-character/);
});
test("wrong status, indexable pages and crawler exposure fail closed", async () => {
  const results = await verifyStaging({ request: fixture({ override: {
    "/": ["text/html", "", 302],
    "/login": ["text/html", "<title>Unexpected login screen</title>"],
    "/programs": ["text/html", '<meta name="robots" content="index, follow"/>'],
    "/programs/quran-memorization": ["text/html", "", 404],
    "/programs/tajweed": ["text/html", '<meta name="robots" content="index, follow"/>'],
    "/programs/arabic": ["text/plain", "invalid MIME"],
    "/robots.txt": ["text/plain", "User-Agent: *\nDisallow: /\nAllow: /programs\n"],
    "/sitemap.xml": ["application/xml", "<urlset><url/></urlset>"],
  } }) });
  assert.ok(results.every(r => !r.ok));
});

test("closed-login smoke rejects early credential collection and inactive closed markers", async () => {
  for (const body of [
    closedLogin + '<input type="password" name="password">',
    closedLogin + "<INPUT TYPE='EMAIL' NAME='email'>",
    closedLogin + '<input name=username>',
    closedLogin.replace(/<div class="login-closed".*?<\/div>/, '<!-- <div class="login-closed" role="status">Unavailable</div> -->'),
    closedLogin.replace(/<meta .*?\/>/, "<script>console.log('<meta name=\"robots\" content=\"noindex\">')</script>"),
  ]) {
    const results = await verifyStaging({ request: fixture({ override: { "/login": ["text/html", body] } }) });
    assert.deepEqual(results.filter(r => !r.ok).map(r => r.path), ["/login"]);
  }
});


test("closed login rejects conflicting robots, hidden notices and alternate editable fields", async () => {
  for (const body of [
    closedLogin + '<meta name="robots" content="index, follow">',
    closedLogin.replace('class="login-closed"', 'class="login-closed" hidden'),
    closedLogin.replace('class="login-closed"', 'class="login-closed" aria-hidden="true"'),
    closedLogin + '<div contenteditable="true">Email</div>',
    closedLogin + '<div contenteditable>Phone</div>',
    closedLogin + '<select name="account"><option>Account</option></select>',
    closedLogin + '<textarea name="secret"></textarea>',
  ]) {
    const results = await verifyStaging({ request: fixture({ override: { "/login": ["text/html", body] } }) });
    assert.deepEqual(results.filter(r => !r.ok).map(r => r.path), ["/login"]);
  }
  const valid = closedLogin.replace('<meta name="robots" content="noindex, nofollow"/>', "<META CONTENT='NOINDEX, NOFOLLOW' NAME='ROBOTS'>") + '<div contenteditable="false">Read only</div>';
  const results = await verifyStaging({ request: fixture({ override: { "/login": ["text/html", valid] } }) });
  assert.ok(results.every(r => r.ok));
});

test("closed notice must not be inside a hidden ancestor", async () => {
  const notice = '<div class="login-closed" role="status">Unavailable</div>';
  for (const wrapping of [
    '<section hidden><div>' + notice + '</div></section>',
    '<section aria-hidden="true"><aside aria-hidden="false">' + notice + '</aside></section>',
  ]) {
    const body = closedLogin.replace(notice, wrapping);
    const results = await verifyStaging({ request: fixture({ override: { "/login": ["text/html", body] } }) });
    assert.deepEqual(results.filter(r => !r.ok).map(r => r.path), ["/login"]);
  }
  const sibling = closedLogin.replace(notice, '<section hidden><br><div>Other</div></section>' + notice);
  const results = await verifyStaging({ request: fixture({ override: { "/login": ["text/html", sibling] } }) });
  assert.ok(results.every(r => r.ok));
});
