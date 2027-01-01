import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import axe from "axe-core";

const audit = async (p: Page) => {
  await p.addScriptTag({ content: axe.source });
  const r = await p.evaluate(async () => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }));
  expect(r.violations.map((v) => v.id)).toEqual([]);
};

const seed = (c: BrowserContext, url: string, l: "ar" | "en", t: "light" | "dark") =>
  c.addCookies([{ name: "usayd_locale", value: l, url }, { name: "usayd_theme", value: t, url }, { name: "XSRF-TOKEN", value: "xsrf-fx", url }]);

test("forgot password flow (EN light & AR RTL dark) with 202 accepted and error mapping", async ({ page, context, baseURL }) => {
  for (const [locale, theme] of [["en", "light"], ["ar", "dark"]] as const) {
    await seed(context, baseURL!, locale, theme);
    let forgotBody: unknown = null;
    await page.route("**/api/v1/auth/password/forgot", async (r) => {
      forgotBody = JSON.parse(r.request().postData() || "{}");
      await r.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ status: "accepted", message: "Accepted" }) });
    });

    await page.goto("/forgot-password");
    if (locale === "ar") {
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    }
    await page.getByLabel(/Email address|البريد الإلكتروني/i).fill("user@example.invalid");
    await page.getByRole("button", { name: /Send Reset Link|إرسال رابط الاستعادة/i }).click();
    await expect(page.getByText(/If your email is registered|إذا كان البريد مسجلاً/i)).toBeVisible();
    expect(forgotBody).toEqual({ email: "user@example.invalid" });
    await audit(page);
  }
});

test("reset password flow with token expiry (410) and success", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  let callCount = 0;
  let resetBody: unknown = null;
  await page.route("**/api/v1/auth/password/reset", async (r) => {
    callCount++;
    if (callCount === 1) {
      await r.fulfill({ status: 410, contentType: "application/problem+json", body: JSON.stringify({ code: "PASSWORD_RESET_TOKEN_EXPIRED", detail: "Expired" }) });
    } else {
      resetBody = JSON.parse(r.request().postData() || "{}");
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "success", message: "OK" }) });
    }
  });

  await page.goto("/reset-password?token=expired123");
  await page.getByLabel(/Email address/i).fill("user@example.invalid");
  await page.getByLabel(/Verification Token/i).fill("expired123");
  await page.getByRole("textbox", { name: "New Password", exact: true }).fill("NewSecurePass123!");
  await page.getByLabel(/Confirm New Password/i).fill("NewSecurePass123!");
  await page.getByRole("button", { name: "Reset Password" }).click();
  await expect(page.getByText(/Password reset token has expired/i)).toBeVisible();

  // Retry with valid token
  await page.getByLabel(/Verification Token/i).fill("valid123");
  await page.getByRole("button", { name: "Reset Password" }).click();
  await expect(page.getByText(/Password successfully reset/i)).toBeVisible();
  expect(resetBody).toEqual({ email: "user@example.invalid", token: "valid123", password: "NewSecurePass123!", password_confirmation: "NewSecurePass123!" });
  await audit(page);
});

test("onboarding flow with timezone load and preference patch Idempotency-Key", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  await page.route("**/api/v1/public/timezones", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: "Africa/Cairo", city_label_en: "Cairo", utc_offset_now: "+02:00" }] }) }));
  let prefHeaders: Record<string, string> = {};
  let prefBody: unknown = null;
  await page.route("**/api/v1/me/preferences", async (r) => {
    prefHeaders = r.request().headers();
    prefBody = JSON.parse(r.request().postData() || "{}");
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { locale: "en", timezone_id: "Africa/Cairo" } }) });
  });

  await page.goto("/onboarding");
  await expect(page.getByRole("heading", { name: "Complete Your Profile Setup" })).toBeVisible();
  await page.getByRole("button", { name: "Save & Continue to Dashboard" }).click();
  await expect(page.getByText(/Preferences saved successfully/i)).toBeVisible();
  expect(prefHeaders["idempotency-key"]).toMatch(/^usayd-/);
  expect(prefBody).toEqual({ locale: "en", timezone_id: "Africa/Cairo" });
  await audit(page);
});

test("redirect aliases", async ({ page }) => {
  await page.goto("/signup");
  await expect(page).toHaveURL(/\/register$/);

  await page.goto("/app");
  await expect(page).toHaveURL(/\/learner$/);

  await page.goto("/app/teachers");
  await expect(page).toHaveURL(/\/teachers$/);

  await page.goto("/app/billing");
  await expect(page).toHaveURL(/\/learner\/subscription$/);

  await page.goto("/teach");
  await expect(page).toHaveURL(/\/teacher$/);
});
