import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import axe from "axe-core";

const audit = async (p: Page) => {
  await p.addScriptTag({ content: axe.source });
  const r = await p.evaluate(async () => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }));
  expect(r.violations.map((v) => v.id)).toEqual([]);
};

const seed = (c: BrowserContext, url: string, l: "ar" | "en", t: "light" | "dark") =>
  c.addCookies([{ name: "usayd_locale", value: l, url }, { name: "usayd_theme", value: t, url }, { name: "XSRF-TOKEN", value: "xsrf-fx", url }]);

test("forgot password flow and accessibility", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  await page.route("**/api/v1/auth/password/forgot", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ message: "OK" }) }));

  await page.goto("/forgot-password");
  await expect(page.getByRole("heading", { name: "Password Recovery" })).toBeVisible();
  await page.getByLabel(/Email address/i).fill("user@example.invalid");
  await page.getByRole("button", { name: "Send Reset Link" }).click();
  await expect(page.getByText(/If your email is registered/i)).toBeVisible();
  await audit(page);
});

test("reset password flow and accessibility", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  await page.route("**/api/v1/auth/password/reset", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ message: "OK" }) }));

  await page.goto("/reset-password?token=secret123");
  await expect(page.getByRole("heading", { name: "Reset Password" })).toBeVisible();
  await page.getByLabel(/Email address/i).fill("user@example.invalid");
  await page.getByLabel(/Verification Token/i).fill("secret123");
  await page.getByLabel(/^New Password$/i).fill("NewSecurePass123!");
  await page.getByLabel(/Confirm New Password/i).fill("NewSecurePass123!");
  await page.getByRole("button", { name: "Reset Password" }).click();
  await expect(page.getByText(/Password successfully reset/i)).toBeVisible();
  await audit(page);
});

test("onboarding flow and accessibility", async ({ page, context, baseURL }) => {
  await seed(context, baseURL!, "en", "light");
  await page.route("**/api/v1/public/timezones", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [{ id: "Africa/Cairo", city_label_en: "Cairo", utc_offset_now: "+02:00" }] }) }));
  await page.route("**/api/v1/me/preferences", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { locale: "en", timezone_id: "Africa/Cairo" } }) }));

  await page.goto("/onboarding");
  await expect(page.getByRole("heading", { name: "Complete Your Profile Setup" })).toBeVisible();
  await page.getByRole("button", { name: "Save & Continue to Dashboard" }).click();
  await expect(page.getByText(/Preferences saved successfully/i)).toBeVisible();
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
