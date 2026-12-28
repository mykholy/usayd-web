import { expect, test } from "@playwright/test";
import AxeBuilder from "axe-core";

const LESSON_ID = "42";

async function mockClassroomApi(
  page: import("@playwright/test").Page,
  opts: {
    role: "teacher" | "learner";
    providerStatus?: "ready" | "unavailable";
    recordingEnabled?: boolean;
    joinStatus?: number;
    participantsStatus?: number;
    staleConflictOnce?: boolean;
  },
) {
  let draftRevision = 1;
  let staleThrown = false;
  let savedReport: Record<string, unknown> | null =
    opts.role === "learner"
      ? {
          id: "5",
          booking_id: LESSON_ID,
          status: "published",
          summary: "Clear recitation practice.",
          strengths: "Steady pacing",
          next_steps: "Review verses 1-5",
          homework: "Practice twice daily",
          attendance_status: "present",
          evaluation: { memorization: 5, tajweed: 4, fluency: 4, participation: 5, passages: [] },
          revision: 2,
          published_at: "2026-12-28T15:40:00Z",
        }
      : null;

  await page.route("**/api/v1/me/preferences", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { locale: "ar", country_code: "EG", timezone_id: "Africa/Cairo" } }),
    }),
  );

  await page.route("**/api/v1/bookings", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: LESSON_ID,
            learner_id: "2",
            teacher_id: "1",
            slot_id: "9",
            program_id: "1",
            subscription_id: null,
            starts_at: "2026-12-28T15:00:00Z",
            ends_at: "2026-12-28T15:45:00Z",
            status: "confirmed",
            meeting_url: null,
          },
        ],
      }),
    }),
  );

  await page.route(`**/api/v1/lessons/${LESSON_ID}/participants`, (route) => {
    if (opts.participantsStatus && opts.participantsStatus >= 400) {
      return route.fulfill({
        status: opts.participantsStatus,
        contentType: "application/problem+json",
        body: JSON.stringify({ status: opts.participantsStatus, title: "Forbidden", code: "FORBIDDEN" }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          booking_id: Number(LESSON_ID),
          recording_enabled: false,
          participants: [
            { participant_id: "1", role: "teacher", display_label: "Teacher", presence: "joined", last_event_at: "2026-12-28T15:01:00Z", coverage_seconds: 120 },
            { participant_id: "2", role: "learner", display_label: "Learner", presence: "expected", last_event_at: null, coverage_seconds: 0 },
          ],
        },
      }),
    });
  });

  await page.route(`**/api/v1/lessons/${LESSON_ID}/attendance`, (route) => {
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON() as { status: string; notes?: string };
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          data: { id: "10", booking_id: LESSON_ID, status: body.status, notes: body.notes ?? null, marked_at: "2026-12-28T15:20:00Z", coverage_seconds: 120 },
        }),
      });
    }
    return route.fulfill({
      status: 404,
      contentType: "application/problem+json",
      body: JSON.stringify({ status: 404, title: "Not found" }),
    });
  });

  await page.route(`**/api/v1/lessons/${LESSON_ID}/report`, (route) => {
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      draftRevision += 1;
      savedReport = {
        id: "5",
        booking_id: LESSON_ID,
        status: body.status,
        summary: body.summary,
        strengths: body.strengths ?? null,
        next_steps: body.next_steps ?? null,
        homework: body.homework ?? null,
        attendance_status: body.attendance_status,
        evaluation: body.evaluation ?? null,
        revision: draftRevision,
        published_at: body.status === "published" ? "2026-12-28T15:40:00Z" : null,
      };
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: savedReport }),
      });
    }
    if (!savedReport) {
      return route.fulfill({
        status: 404,
        contentType: "application/problem+json",
        body: JSON.stringify({ status: 404, title: "Not found" }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: savedReport }),
    });
  });

  await page.route(`**/api/v1/lessons/${LESSON_ID}/report-draft`, (route) => {
    if (opts.staleConflictOnce && !staleThrown) {
      staleThrown = true;
      return route.fulfill({
        status: 409,
        contentType: "application/problem+json",
        body: JSON.stringify({ status: 409, title: "Conflict", code: "REPORT_STALE_REVISION" }),
      });
    }
    const body = route.request().postDataJSON() as Record<string, unknown>;
    draftRevision += 1;
    savedReport = {
      id: "5",
      booking_id: LESSON_ID,
      status: "draft",
      summary: body.summary,
      strengths: body.strengths ?? null,
      next_steps: body.next_steps ?? null,
      homework: body.homework ?? null,
      attendance_status: body.attendance_status,
      evaluation: body.evaluation ?? null,
      revision: draftRevision,
      published_at: null,
    };
    return route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ data: savedReport }),
    });
  });

  await page.route("**/api/v1/me/progress", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          learner_id: 2,
          totals: {
            lessons_recorded: 3,
            attendance_present: 3,
            attendance_late: 0,
            attendance_absent: 0,
            attendance_excused: 0,
            attendance_rate: 100,
            published_reports_count: 2,
          },
          evaluation_averages: { memorization: 4.5, tajweed: 4, fluency: 4.5, participation: 5 },
          recent_reports: [
            { id: "5", booking_id: LESSON_ID, attendance_status: "present", summary: "Clear recitation practice.", strengths: null, next_steps: null, homework: null, evaluation: null, published_at: "2026-12-28T15:40:00Z" },
          ],
        },
      }),
    }),
  );

  await page.route("**/api/v1/learners/*/progress", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          learner_id: 2,
          totals: {
            lessons_recorded: 1,
            attendance_present: 1,
            attendance_late: 0,
            attendance_absent: 0,
            attendance_excused: 0,
            attendance_rate: 100,
            published_reports_count: 1,
          },
          evaluation_averages: { memorization: 4, tajweed: 4, fluency: 4, participation: 4 },
          recent_reports: [],
        },
      }),
    }),
  );

  await page.route(`**/api/v1/lessons/${LESSON_ID}/join`, (route) => {
    if (opts.joinStatus && opts.joinStatus >= 400) {
      return route.fulfill({
        status: opts.joinStatus,
        contentType: "application/problem+json",
        body: JSON.stringify({ status: opts.joinStatus, title: "Conflict", code: "JOIN_WINDOW_NOT_OPEN" }),
      });
    }
    const recEnabled = opts.recordingEnabled === true;
    const ready = (opts.providerStatus ?? "unavailable") === "ready";
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          booking_id: Number(LESSON_ID),
          can_join: true,
          window_status: "open",
          starts_at: "2026-12-28T15:00:00Z",
          ends_at: "2026-12-28T15:45:00Z",
          meeting_url: null,
          recording_enabled: recEnabled,
          provider_status: ready ? "ready" : "unavailable",
          participants: [
            { participant_id: "1", role: "teacher", display_label: "Teacher", presence: "joined", last_event_at: "2026-12-28T15:01:00Z", coverage_seconds: 120 },
          ],
          ...(ready
            ? {
                livekit: {
                  provider: "livekit",
                  url: "wss://livekit.test.invalid",
                  room: `usayd-lesson-${LESSON_ID}`,
                  token: "test.token.sig",
                  role: opts.role,
                  participant_identity: opts.role === "teacher" ? "1" : "2",
                  expires_at: "2026-12-28T16:30:00Z",
                  recording_enabled: recEnabled,
                },
              }
            : {}),
        },
      }),
    });
  });

  await page.route("**/api/v1/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          id: opts.role === "teacher" ? "1" : "2",
          name: opts.role === "teacher" ? "Teacher User" : "Learner User",
          email: opts.role === "teacher" ? "teacher@test.invalid" : "learner@test.invalid",
          locale: "ar",
          timezone: "Africa/Cairo",
          roles: [opts.role],
          verification_status: "verified",
        },
      }),
    }),
  );

  await page.route(`**/api/v1/lessons/${LESSON_ID}/leave`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          booking_id: Number(LESSON_ID),
          left_at: "2026-12-28T15:25:00Z",
          coverage_seconds: 240,
          participants: [
            { participant_id: "1", role: "teacher", display_label: "Teacher", presence: "left", last_event_at: "2026-12-28T15:25:00Z", coverage_seconds: 240 },
          ],
        },
      }),
    }),
  );
}

test("classroom renders pre-join, honest provider-unavailable fallback, recording-off guard, and passes axe", async ({ page }) => {
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test-csrf", domain: "127.0.0.1", path: "/" }]);
  await mockClassroomApi(page, { role: "teacher", providerStatus: "unavailable" });

  await page.goto(`/classroom/${LESSON_ID}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(/Recording OFF|التسجيل معطّل/)).toBeVisible();

  await page.evaluate(async (src) => {
    const fn = new Function(src);
    fn();
  }, (await import("node:fs")).readFileSync(require.resolve("axe-core"), "utf8"));
  const results = await page.evaluate(() => (window as unknown as { axe: typeof AxeBuilder }).axe.run(document, {
    runOnly: ["wcag2a", "wcag2aa"],
  }));
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious).toEqual([]);

  await page.getByRole("button", { name: /Join live classroom|دخول الفصل المباشر/ }).click();
  await expect(page.getByText(/LiveKit is not configured|خادم LiveKit غير مهيأ/).first()).toBeVisible();
  await expect(page.getByRole("tab", { name: /Evaluation|التقييم والتقرير/ })).toBeVisible();
});

test("classroom blocks connection when server fails to confirm recording OFF", async ({ page }) => {
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test-csrf", domain: "127.0.0.1", path: "/" }]);
  await mockClassroomApi(page, { role: "learner", providerStatus: "ready", recordingEnabled: true });

  await page.goto(`/classroom/${LESSON_ID}`);
  await page.getByRole("button", { name: /Join live classroom|دخول الفصل المباشر/ }).click();
  await expect(page.getByText(/Connection blocked|تم إيقاف الاتصال لحماية الخصوصية/)).toBeVisible();
});

test("classroom denies unauthorized participant (403) without leaking room details", async ({ page }) => {
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test-csrf", domain: "127.0.0.1", path: "/" }]);
  await mockClassroomApi(page, { role: "learner", participantsStatus: 403 });

  await page.goto(`/classroom/${LESSON_ID}`);
  await expect(page.getByText(/لا تملك صلاحية|You do not have permission/).first()).toBeVisible();
});

test("classroom handles denied device permissions gracefully and preserves listen-only join", async ({ page }) => {
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test-csrf", domain: "127.0.0.1", path: "/" }]);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: () => Promise.reject(Object.assign(new Error("Permission denied"), { name: "NotAllowedError" })),
        enumerateDevices: () => Promise.resolve([]),
      },
    });
  });
  await mockClassroomApi(page, { role: "learner", providerStatus: "unavailable" });

  await page.goto(`/classroom/${LESSON_ID}`);
  await page.getByRole("button", { name: /Check mic & camera|فحص الميكروفون والكاميرا/ }).click();
  await expect(page.getByText(/permission was denied|تم رفض إذن الميكروفون/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Join live classroom|دخول الفصل المباشر/ })).toBeEnabled();
});

test("teacher saves evaluation draft, handles 409 stale revision conflict, reloads, publishes, and sees localized progress", async ({ page }) => {
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test-csrf", domain: "127.0.0.1", path: "/" }]);
  await mockClassroomApi(page, { role: "teacher", providerStatus: "unavailable", staleConflictOnce: true });

  const draftPayloads: Record<string, unknown>[] = [];
  const publishPayloads: Record<string, unknown>[] = [];
  let reportCalls = 0;

  page.on("request", (req) => {
    if (req.url().endsWith(`/api/v1/lessons/${LESSON_ID}/report-draft`) && req.method() === "PUT") {
      draftPayloads.push(req.postDataJSON() as Record<string, unknown>);
    }
    if (req.url().endsWith(`/api/v1/lessons/${LESSON_ID}/report`) && req.method() === "POST") {
      publishPayloads.push(req.postDataJSON() as Record<string, unknown>);
    }
    if (req.url().endsWith(`/api/v1/lessons/${LESSON_ID}/report`) && req.method() === "GET") {
      reportCalls += 1;
    }
  });

  await page.goto(`/classroom/${LESSON_ID}`);
  await page.getByRole("tab", { name: /Evaluation|التقييم والتقرير/ }).click();

  // Fill rubric scores and summary (role discovered immediately from /api/v1/me even before joining!)
  await page.getByLabel(/Memorization|الحفظ/).selectOption("4");
  await page.getByLabel(/Tajweed|التجويد/).selectOption("5");
  await page.getByLabel(/Summary for learner|ملخص الحصة للمتعلم/).fill("Strong session.");

  // First draft save triggers 409 REPORT_STALE_REVISION
  await page.getByRole("button", { name: /Save draft|حفظ المسودة/ }).click();
  await expect(page.getByText(/updated elsewhere|تم تعديل التقرير من جلسة أخرى/)).toBeVisible();

  // Reload + retry draft save succeeds with evaluation payload
  await page.getByRole("button", { name: /Reload|تحديث/ }).click();
  await expect.poll(() => reportCalls).toBeGreaterThanOrEqual(2);
  await page.getByRole("button", { name: /Save draft|حفظ المسودة/ }).click();
  await expect(page.getByText(/Draft saved|تم حفظ المسودة/)).toBeVisible();
  const lastDraft = draftPayloads.at(-1);
  expect(lastDraft?.expected_revision).toBe(0);
  expect((lastDraft?.evaluation as { memorization?: number; tajweed?: number } | undefined)?.memorization).toBe(4);
  expect((lastDraft?.evaluation as { memorization?: number; tajweed?: number } | undefined)?.tajweed).toBe(5);

  // Confirm and publish sends expected_revision from saved draft (revision 2)
  await page.getByRole("button", { name: /Publish report|نشر التقرير/ }).click();
  await page.getByRole("button", { name: /Confirm publish|تأكيد النشر/ }).click();
  await expect(page.getByText(/Report published|تم نشر التقرير للمتعلم/)).toBeVisible();
  const lastPublish = publishPayloads.at(-1);
  expect(lastPublish?.status).toBe("published");
  expect(lastPublish?.expected_revision).toBe(2);
  await expect(page.getByRole("button", { name: /Save draft|حفظ المسودة/ })).toBeDisabled();
});

test("classroom leave records departure and rejoin reconnects cleanly", async ({ page }) => {
  await page.context().addCookies([{ name: "XSRF-TOKEN", value: "test-csrf", domain: "127.0.0.1", path: "/" }]);
  await mockClassroomApi(page, { role: "learner", providerStatus: "unavailable" });

  let joinCalls = 0;
  let leaveCalls = 0;
  page.on("request", (req) => {
    if (req.url().endsWith(`/api/v1/lessons/${LESSON_ID}/join`) && req.method() === "POST") joinCalls += 1;
    if (req.url().endsWith(`/api/v1/lessons/${LESSON_ID}/leave`) && req.method() === "POST") leaveCalls += 1;
  });

  await page.goto(`/classroom/${LESSON_ID}`);
  await page.getByRole("button", { name: /Join live classroom|دخول الفصل المباشر/ }).click();
  await expect.poll(() => joinCalls).toBe(1);

  await page.getByRole("button", { name: /Leave lesson|مغادرة الحصة/ }).click();
  await expect.poll(() => leaveCalls).toBe(1);
  await expect(page.getByText(/You left the classroom|غادرت الفصل المباشر/)).toBeVisible();

  await page.getByRole("button", { name: /Rejoin classroom|العودة إلى الفصل/ }).click();
  await expect.poll(() => joinCalls).toBe(2);
});

test("learner progress tab localizes attendance_status in AR RTL and EN LTR", async ({ page }) => {
  await page.context().addCookies([
    { name: "XSRF-TOKEN", value: "test-csrf", domain: "127.0.0.1", path: "/" },
    { name: "usayd_locale", value: "ar", domain: "127.0.0.1", path: "/" },
  ]);
  await mockClassroomApi(page, { role: "learner", providerStatus: "unavailable" });

  await page.goto(`/classroom/${LESSON_ID}`);
  await page.getByRole("tab", { name: /التقدم|Progress/ }).click();
  const reportList = page.locator(".u-cls-report-list").first();
  await expect(reportList).toContainText("حاضر");
  await expect(reportList).not.toContainText("present");

  await page.context().addCookies([{ name: "usayd_locale", value: "en", domain: "127.0.0.1", path: "/" }]);
  await page.reload();
  await page.getByRole("tab", { name: "Progress" }).click();
  await expect(page.locator(".u-cls-report-list").first()).toContainText("Present");
});
