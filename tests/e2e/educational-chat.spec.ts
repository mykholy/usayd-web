import { expect, test } from "@playwright/test";
import AxeBuilder from "axe-core";

const CONV_ID = "101";

function buildConversation(overrides: Record<string, unknown> = {}) {
  return {
    id: CONV_ID,
    assignment_id: "55",
    status: "active",
    last_seq: 3,
    unread_count: 1,
    pinned: false,
    muted_until: null,
    last_read_seq: 2,
    counterpart: { id: "10", display_name: "Ustadh Tariq", role: "teacher" },
    last_message: {
      id: "3",
      conversation_id: CONV_ID,
      sender_id: "10",
      client_id: "c-3",
      seq: 3,
      type: "text",
      body: "راجع سورة الفاتحة قبل الحصة.",
      payload: {},
      reply_to_id: null,
      edited_at: null,
      deleted_at: null,
      sent_at: "2026-12-30T09:05:00Z",
      version: 1,
    },
    capabilities: {
      can_send: true,
      can_report: true,
      can_edit: false,
      can_delete: false,
      can_send_media: false,
      can_send_audio: false,
      is_minor_supervised: false,
      quiet_hours_active: false,
    },
    next_lesson: {
      booking_id: "42",
      starts_at: "2026-12-30T15:00:00Z",
      ends_at: "2026-12-30T15:45:00Z",
      status: "confirmed",
      can_join: true,
    },
    updated_at: "2026-12-30T09:05:00Z",
    ...overrides,
  };
}

function buildMessages() {
  return [
    {
      id: "1",
      conversation_id: CONV_ID,
      sender_id: "2",
      client_id: "c-1",
      seq: 1,
      type: "text",
      body: "Assalamu alaikum, ready for today's lesson.",
      payload: {},
      reply_to_id: null,
      edited_at: null,
      deleted_at: null,
      sent_at: "2026-12-30T09:00:00Z",
      version: 1,
    },
    {
      id: "2",
      conversation_id: CONV_ID,
      sender_id: "10",
      client_id: "c-2",
      seq: 2,
      type: "ayah_ref",
      body: "Focus on clear madd here.",
      payload: { surah: 1, from_ayah: 1, to_ayah: 7 },
      reply_to_id: null,
      edited_at: null,
      deleted_at: null,
      sent_at: "2026-12-30T09:02:00Z",
      version: 1,
    },
    {
      id: "3",
      conversation_id: CONV_ID,
      sender_id: "10",
      client_id: "c-3",
      seq: 3,
      type: "lesson_summary",
      body: "Lesson report published.",
      payload: { report_id: "8", lesson_id: "42" },
      reply_to_id: null,
      edited_at: null,
      deleted_at: null,
      sent_at: "2026-12-30T09:05:00Z",
      version: 1,
    },
  ];
}

async function mockProfile(page: import("@playwright/test").Page, role: "learner" | "teacher") {
  await page.route("**/api/v1/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          id: role === "learner" ? "2" : "10",
          name: role === "learner" ? "Learner User" : "Teacher User",
          email: "synthetic@example.invalid",
          locale: "ar",
          timezone: "Africa/Cairo",
          roles: [role],
          verification_status: "verified",
        },
      }),
    }),
  );
}

async function runAxeCheck(page: import("@playwright/test").Page) {
  await page.evaluate(
    (src) => {
      const fn = new Function(src);
      fn();
    },
    (await import("node:fs")).readFileSync(require.resolve("axe-core"), "utf8"),
  );
  const results = await page.evaluate(() =>
    (window as unknown as { axe: typeof AxeBuilder }).axe.run(document, {
      runOnly: ["wcag2a", "wcag2aa"],
    }),
  );
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(serious).toEqual([]);
}

test("learner chat renders AR/EN threads, ayah_ref, report link, sends messages, updates prefs, reports confidentially, and passes axe", async ({ page, isMobile }) => {
  await page.context().addCookies([
    { name: "XSRF-TOKEN", value: "test-csrf", domain: "127.0.0.1", path: "/" },
    { name: "usayd_locale", value: "ar", domain: "127.0.0.1", path: "/" },
  ]);
  await mockProfile(page, "learner");

  let conversation = buildConversation();
  const messages = buildMessages();
  const sentPayloads: Record<string, unknown>[] = [];
  const reportPayloads: Record<string, unknown>[] = [];
  const prefPayloads: Record<string, unknown>[] = [];

  await page.route("**/api/v1/conversations?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [conversation], meta: { next_cursor: null, has_more: false } }),
    }),
  );
  await page.route(`**/api/v1/conversations/${CONV_ID}/messages?*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: messages, meta: { next_cursor: null, has_more: false } }),
    }),
  );
  await page.route(`**/api/v1/conversations/${CONV_ID}/messages`, (route) => {
    const req = route.request();
    if (req.method() !== "POST") return route.fallback();
    const body = req.postDataJSON() as Record<string, unknown>;
    expect(req.headers()["idempotency-key"]).toBeTruthy();
    sentPayloads.push(body);
    const created = {
      id: String(messages.length + 1),
      conversation_id: CONV_ID,
      sender_id: "2",
      client_id: body.client_id,
      seq: messages.length + 1,
      type: body.type,
      body: body.body ?? null,
      payload: body.payload ?? {},
      reply_to_id: body.reply_to_id ?? null,
      edited_at: null,
      deleted_at: null,
      sent_at: "2026-12-30T09:10:00Z",
      version: 1,
    };
    messages.push(created as ReturnType<typeof buildMessages>[number]);
    return route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ data: created }),
    });
  });
  await page.route(`**/api/v1/conversations/${CONV_ID}/preferences`, (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    prefPayloads.push(body);
    conversation = buildConversation({
      ...conversation,
      pinned: body.pinned !== undefined ? body.pinned : conversation.pinned,
      unread_count: body.last_read_seq !== undefined ? 0 : conversation.unread_count,
    });
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: conversation }),
    });
  });
  await page.route("**/api/v1/messages/*/report", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    reportPayloads.push(body);
    return route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ data: { report_id: "rep-1", status: "open" } }),
    });
  });

  await page.goto("/learner/messages");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Ustadh Tariq").first()).toBeVisible();

  // On mobile single-pane, open the conversation thread first
  const backBtn = page.getByRole("button", { name: /العودة للمحادثات|Back to conversations/ });
  if (isMobile) {
    await page.getByRole("button", { name: /Ustadh Tariq/ }).click();
    await expect(backBtn).toBeVisible();
  }

  await expect(page.getByText("Assalamu alaikum, ready for today's lesson.")).toBeVisible();
  await expect(page.getByText(/سورة 1 · الآيات 1–7|Surah 1 · Ayahs 1–7/)).toBeVisible();

  // Check zero horizontal overflow + axe WCAG 2.0 AA
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  );
  expect(overflow).toBe(true);
  await runAxeCheck(page);

  // Send text message
  await page.getByLabel(/نص الرسالة|Message text/).fill("جزاكم الله خيرًا");
  await page.getByRole("button", { name: /^إرسال$|^Send$/ }).click();
  await expect(page.getByRole("log").getByText("جزاكم الله خيرًا")).toBeVisible();
  expect(sentPayloads[0]?.type).toBe("text");
  expect(sentPayloads[0]?.client_id).toBeTruthy();

  // Send ayah_ref message using locked snake_case payload keys (#305)
  await page.getByRole("button", { name: /مرجع آية|Ayah reference/ }).click();
  await page.getByLabel(/رقم السورة|Surah number/).fill("2");
  await page.getByLabel(/من آية|From ayah/).fill("255");
  await page.getByLabel(/إلى آية|To ayah/).fill("255");
  await page.getByRole("button", { name: /^إرسال$|^Send$/ }).click();
  await expect(page.getByText(/سورة 2 · الآيات 255–255|Surah 2 · Ayahs 255–255/)).toBeVisible();
  expect(sentPayloads[1]?.type).toBe("ayah_ref");
  expect(sentPayloads[1]?.payload).toEqual({ surah: 2, from_ayah: 255, to_ayah: 255 });

  // Pin conversation preference
  await page.getByRole("button", { name: /^تثبيت$|^Pin$/ }).click();
  await expect.poll(() => prefPayloads.length).toBeGreaterThanOrEqual(1);
  expect(prefPayloads[0]?.pinned).toBe(true);

  // Report counterpart message with safeguarding reason
  await page.getByRole("button", { name: /^إبلاغ$|^Report$/ }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel(/سبب الإبلاغ|Reason/).selectOption("safeguarding");
  await dialog.getByRole("button", { name: /إرسال البلاغ|Submit report/ }).click();
  await expect(page.getByText(/تم استلام البلاغ|report was received confidentially/)).toBeVisible();
  expect(reportPayloads[0]?.reason).toBe("safeguarding");
});

test("chat enforces minor-supervised read-only lock banner and disables composer (CHAT-005)", async ({ page }) => {
  await page.context().addCookies([
    { name: "XSRF-TOKEN", value: "test-csrf", domain: "127.0.0.1", path: "/" },
    { name: "usayd_locale", value: "en", domain: "127.0.0.1", path: "/" },
  ]);
  await mockProfile(page, "learner");

  const locked = buildConversation({
    status: "read_only",
    capabilities: {
      can_send: false,
      can_report: true,
      can_edit: false,
      can_delete: false,
      can_send_media: false,
      can_send_audio: false,
      is_minor_supervised: true,
      quiet_hours_active: false,
    },
  });

  await page.route("**/api/v1/conversations?*", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [locked] }) }),
  );
  await page.route(`**/api/v1/conversations/${CONV_ID}/messages?*`, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) }),
  );

  await page.goto("/learner/messages");
  if (!(await page.getByText(/Private messaging is disabled for minor accounts/).isVisible())) {
    await page.getByRole("button", { name: /Ustadh Tariq/ }).click();
  }
  await expect(page.getByText(/Private messaging is disabled for minor accounts/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Send$/ })).toBeDisabled();
});

test("chat shows honest empty, feature-disabled, and 403 states with zero fake conversations", async ({ page }) => {
  await page.context().addCookies([
    { name: "XSRF-TOKEN", value: "test-csrf", domain: "127.0.0.1", path: "/" },
    { name: "usayd_locale", value: "en", domain: "127.0.0.1", path: "/" },
  ]);
  await mockProfile(page, "teacher");

  // 1. Empty inbox
  await page.route("**/api/v1/conversations?*", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) }),
  );
  await page.goto("/teacher/messages");
  await expect(page.getByText("No conversations yet")).toBeVisible();

  // 2. Feature disabled (403 CHAT_DISABLED)
  await page.unroute("**/api/v1/conversations?*");
  await page.route("**/api/v1/conversations?*", (route) =>
    route.fulfill({
      status: 403,
      contentType: "application/problem+json",
      body: JSON.stringify({ status: 403, title: "Disabled", code: "CHAT_DISABLED" }),
    }),
  );
  await page.reload();
  await expect(page.getByText("Educational chat is not enabled yet")).toBeVisible();

  // 3. Denied (403 CHAT_ACCESS_DENIED)
  await page.unroute("**/api/v1/conversations?*");
  await page.route("**/api/v1/conversations?*", (route) =>
    route.fulfill({
      status: 403,
      contentType: "application/problem+json",
      body: JSON.stringify({ status: 403, title: "Forbidden", code: "CHAT_ACCESS_DENIED" }),
    }),
  );
  await page.reload();
  await expect(page.getByText("You cannot access these messages")).toBeVisible();
});
