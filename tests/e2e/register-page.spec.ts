import { test, expect } from "@playwright/test";
import axe from "axe-core";

for (const locale of ["ar", "en"] as const) {
  for (const theme of ["light", "dark"] as const) {
    test(`register page is accessible, noindex and responsive ${locale} ${theme}`, async ({ page, context, baseURL }) => {
      if (!baseURL) throw Error("Missing local origin");
      await context.addCookies([
        { name: "usayd_locale", value: locale, url: baseURL },
        { name: "usayd_theme", value: theme, url: baseURL },
      ]);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
      const response = await page.goto("/register");
      expect(response?.status()).toBe(200);
      const rev = response?.headers()["x-usayd-revision"];
      expect(rev).toMatch(/^[a-f0-9]{40}$/);

      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /nofollow/);
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.getByRole("heading", { level: 1, name: locale === "ar" ? "إنشاء حساب" : "Create account" })).toBeVisible();

      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        await page.addScriptTag({ content: axe.source });
        const result = await page.evaluate(async () => await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run());
        expect(result.violations.map((v) => v.id)).toEqual([]);
      }
    });
  }
}

test("register form validates locally, maps RFC 7807 422, shows honest 409/429/503 errors, and succeeds on 201", async ({ page, context, baseURL }) => {
  if (!baseURL) throw Error("Missing local origin");
  await context.addCookies([{ name: "usayd_locale", value: "en", url: baseURL }]);
  await page.goto("/register");

  // Client validation: empty submit
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Review the highlighted fields below." }).first()).toBeVisible();
  await expect(page.locator("#reg-name")).toHaveAttribute("aria-invalid", "true");

  // Password mismatch
  await page.locator("#reg-name").fill("Amina Test");
  await page.locator("#reg-email").fill("amina@example.invalid");
  await page.locator("#reg-password").fill("strongpass123");
  await page.locator("#reg-password-confirm").fill("differentpass");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("#reg-password-confirm-error")).toContainText("Passwords do not match.");

  // Mock CSRF + 422 RFC 7807
  await page.route("**/sanctum/csrf-cookie", async (route) => {
    await context.addCookies([{ name: "XSRF-TOKEN", value: "reg-csrf%3D", url: baseURL }]);
    await route.fulfill({ status: 204 });
  });
  let mode: "422" | "409" | "429" | "503" | "201" = "422";
  await page.route("**/api/v1/auth/register", async (route) => {
    const req = route.request();
    expect(await req.headerValue("x-xsrf-token")).toBe("reg-csrf=");
    if (mode === "422") {
      return route.fulfill({
        status: 422,
        contentType: "application/problem+json",
        body: JSON.stringify({
          type: "https://usaydacademy.com/problems/validation",
          title: "Validation failed",
          status: 422,
          detail: "Private backend detail must not leak",
          instance: "/api/v1/auth/register",
          errors: { email: ["already registered"] },
        }),
      });
    }
    if (mode === "409") return route.fulfill({ status: 409, contentType: "application/problem+json", body: JSON.stringify({ status: 409, code: "EMAIL_CONFLICT" }) });
    if (mode === "429") return route.fulfill({ status: 429, contentType: "application/problem+json", body: JSON.stringify({ status: 429 }) });
    if (mode === "503") return route.fulfill({ status: 503, contentType: "application/problem+json", body: JSON.stringify({ status: 503 }) });
    const body = req.postDataJSON();
    expect(body.name).toBe("Amina Test");
    expect(body.email).toBe("amina@example.invalid");
    expect(body.password_confirmation).toBe("strongpass123");
    expect(body.timezone).toBe("Africa/Cairo");
    return route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          user: { id: "u-1", name: "Amina Test", email: "amina@example.invalid", locale: "en" },
          session_authenticated: true,
        },
      }),
    });
  });

  const submitWith = async (next: typeof mode) => {
    mode = next;
    await page.locator("#reg-password").fill("strongpass123");
    await page.locator("#reg-password-confirm").fill("strongpass123");
    await page.locator("#reg-timezone").selectOption("Africa/Cairo");
    await page.getByRole("button", { name: "Create account" }).click();
  };

  await submitWith("422");
  await expect(page.locator("#reg-email-error")).toContainText("Enter a valid value.");
  await expect(page.locator("body")).not.toContainText("Private backend detail");
  await expect(page.locator("#reg-password")).toHaveValue("");

  await submitWith("409");
  await expect(page.getByRole("alert").filter({ hasText: "already be registered" }).first()).toBeVisible();

  await submitWith("429");
  await expect(page.getByRole("alert").filter({ hasText: "Too many attempts" }).first()).toBeVisible();

  await submitWith("503");
  await expect(page.getByRole("alert").filter({ hasText: "currently unavailable" }).first()).toBeVisible();

  await submitWith("201");
  await expect(page.getByRole("status")).toContainText("Your account was created");
});

test("register form validates optional E.164 phone and displays adult pilot notice", async ({ page, context, baseURL }) => {
  if (!baseURL) throw Error("Missing local origin");
  await context.addCookies([{ name: "usayd_locale", value: "en", url: baseURL }]);
  await page.goto("/register");

  await expect(page.getByText("Registration is open for adult participants in this pilot phase.")).toBeVisible();

  // Invalid phone
  await page.locator("#reg-name").fill("Test User");
  await page.locator("#reg-email").fill("test@example.invalid");
  await page.locator("#reg-phone").fill("not-e164");
  await page.locator("#reg-password").fill("strongpass123");
  await page.locator("#reg-password-confirm").fill("strongpass123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator("#reg-phone-error")).toContainText("Enter a valid E.164 phone number");

  // Valid phone
  await page.locator("#reg-phone").fill("+12125550199");
  await page.route("**/sanctum/csrf-cookie", async (route) => {
    await context.addCookies([{ name: "XSRF-TOKEN", value: "reg-csrf%3D", url: baseURL }]);
    await route.fulfill({ status: 204 });
  });
  await page.route("**/api/v1/auth/register", async (route) => {
    const body = route.request().postDataJSON();
    expect(body.phone).toBe("+12125550199");
    return route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          user: { id: "u-2", name: "Test User", email: "test@example.invalid", locale: "en" },
          session_authenticated: true,
        },
      }),
    });
  });
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toContainText("Your account was created");
});

