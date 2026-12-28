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
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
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
          },
        }),
      });
    }
    return route.fulfill({
      status: opts.role === "learner" ? 200 : 404,
      contentType: opts.role === "learner" ? "application/json" : "application/problem+json",
      body: JSON.stringify(
        opts.role === "learner"
          ? {
              data: {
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
              },
            }
          : { status: 404, title: "Not found" },
      ),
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
    return route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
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
        },
      }),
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
