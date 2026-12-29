"use client";
import Link from "next/link";
import {useRef,useState,useSyncExternalStore} from "react";
import type {FormEvent} from "react";
import type {Locale} from "../../lib/preferences/display";
import {createBrowserSessionClient,SessionError} from "../../lib/api/browser-session";
import {mapFormProblem} from "../../lib/forms/problem-errors";
import {oneOf,requiredText,validateForm} from "../../lib/forms/validation";
import {FormErrorFocus} from "../ui/form-errors";

const TIMEZONES = [
  "",
  "Africa/Cairo",
  "Asia/Riyadh",
  "Asia/Dubai",
  "Asia/Amman",
  "Europe/London",
  "America/New_York",
  "UTC",
] as const;

const copy = {
  ar: {
    legend: "بيانات إنشاء الحساب",
    name: "الاسم الكامل",
    email: "البريد الإلكتروني",
    phone: "رقم الهاتف (اختياري بصيغة E.164، مثال: +201012345678)",
    password: "كلمة المرور (8 أحرف على الأقل)",
    confirm: "تأكيد كلمة المرور",
    timezone: "المنطقة الزمنية (اختياري)",
    tzDefault: "تحديد تلقائي / غير محدد",
    adultNotice: "التسجيل متاح للمشاركين البالغين في هذه المرحلة التجريبية.",
    show: "إظهار كلمات المرور",
    hide: "إخفاء كلمات المرور",
    submit: "إنشاء حساب",
    busy: "جارٍ إنشاء الحساب…",
    mismatch: "كلمتا المرور غير متطابقتين.",
    review: "راجع الحقول المميزة أدناه.",
    conflict: "تعذر إنشاء الحساب؛ قد يكون البريد الإلكتروني مسجلًا مسبقًا.",
    denied: "التسجيل غير متاح أو مرفوض حاليًا.",
    csrf: "انتهت صلاحية جلسة الأمان. أعد تحميل الصفحة وحاول مرة أخرى.",
    rate: "محاولات كثيرة. حاول لاحقًا.",
    unavailable: "تعذر الاتصال بخدمة التسجيل حاليًا. حاول لاحقًا.",
    created: "تم إنشاء حسابك وبدء جلستك بنجاح.",
    goLearner: "الانتقال إلى بوابة المتعلم",
    backLogin: "العودة إلى صفحة الدخول",
  },
  en: {
    legend: "Account registration details",
    name: "Full name",
    email: "Email address",
    phone: "Phone number (optional E.164 format, e.g. +12125550199)",
    password: "Password (minimum 8 characters)",
    confirm: "Confirm password",
    timezone: "Timezone (optional)",
    tzDefault: "Not specified (default)",
    adultNotice: "Registration is open for adult participants in this pilot phase.",
    show: "Show passwords",
    hide: "Hide passwords",
    submit: "Create account",
    busy: "Creating account…",
    mismatch: "Passwords do not match.",
    review: "Review the highlighted fields below.",
    conflict: "Could not create the account; this email may already be registered.",
    denied: "Registration is currently unavailable or denied.",
    csrf: "Security session expired. Reload the page and try again.",
    rate: "Too many attempts. Try again later.",
    unavailable: "Registration service is currently unavailable. Try again later.",
    created: "Your account was created and your session is active.",
    goLearner: "Go to learner portal",
    backLogin: "Back to sign-in notice",
  },
} as const;

type RegisterField = "name" | "email" | "phone" | "password" | "password_confirmation" | "timezone";

const schema = {
  name: requiredText({ min: 1, max: 255 }),
  email: requiredText({ min: 3, max: 255, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ }),
  phone: (value: FormDataEntryValue | null) => {
    if (value === null || value === "") return { ok: true as const, value: "" };
    if (typeof value !== "string") return { ok: false as const, code: "invalid" as const };
    const trimmed = value.trim();
    if (!trimmed) return { ok: true as const, value: "" };
    if (!/^\+[1-9]\d{1,14}$/.test(trimmed)) return { ok: false as const, code: "invalid" as const };
    return { ok: true as const, value: trimmed };
  },
  password: requiredText({ min: 8, max: 4096, trim: false }),
  password_confirmation: requiredText({ min: 8, max: 4096, trim: false }),
  timezone: (value: FormDataEntryValue | null) => {
    if (value === null || value === "") return { ok: true as const, value: "" };
    return oneOf(TIMEZONES)(value);
  },
};

const subscribeHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function RegisterForm({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const hydrated = useSyncExternalStore(subscribeHydration, clientSnapshot, serverSnapshot);
  const [show, setShow] = useState(false);
  const [state, setState] = useState<"idle" | "pending" | "created">("idle");
  const [summary, setSummary] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<RegisterField, string>>>({});
  const [attempt, setAttempt] = useState(0);
  const inFlight = useRef(false);

  function clearPasswords(form: HTMLFormElement) {
    for (const key of ["password", "password_confirmation"] as const) {
      const el = form.elements.namedItem(key);
      if (el instanceof HTMLInputElement) el.value = "";
    }
    setShow(false);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hydrated || inFlight.current || state === "created") return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const parsed = validateForm(schema, data, locale);
    const nextErrors: Partial<Record<RegisterField, string>> = parsed.ok ? {} : { ...parsed.errors };
    if (parsed.ok && parsed.values.password !== parsed.values.password_confirmation) {
      nextErrors.password_confirmation = c.mismatch;
    }
    if (nextErrors.phone) {
      nextErrors.phone = locale === "ar" ? "يجب أن يكون رقم الهاتف بصيغة E.164 الصحيحة (مثل +201012345678)." : "Enter a valid E.164 phone number (e.g. +12125550199).";
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setSummary(c.review);
      setAttempt((value) => value + 1);
      return;
    }
    if (!parsed.ok) return;

    inFlight.current = true;
    setState("pending");
    setSummary("");
    setFieldErrors({});
    try {
      const client = createBrowserSessionClient({ locale, mapProblem: mapFormProblem });
      await client.register({
        name: parsed.values.name,
        email: parsed.values.email,
        password: parsed.values.password,
        password_confirmation: parsed.values.password_confirmation,
        locale,
        ...(parsed.values.timezone ? { timezone: parsed.values.timezone } : {}),
        ...(parsed.values.phone ? { phone: parsed.values.phone } : {}),
      });
      form.reset();
      setShow(false);
      setState("created");
    } catch (err) {
      clearPasswords(form);
      if (err instanceof SessionError) {
        if (err.kind === "csrf" || err.status === 419) {
          setSummary(c.csrf);
        } else if (err.status === 422 && err.problem) {
          const mapped: Partial<Record<RegisterField, string>> = {};
          for (const key of ["name", "email", "phone", "password", "password_confirmation", "timezone"] as const) {
            const msg = err.problem.fieldErrors[key];
            if (msg) mapped[key] = msg;
          }
          setFieldErrors(mapped);
          setSummary(err.problem.message);
        } else if (err.status === 409) {
          setSummary(c.conflict);
        } else if (err.status === 401 || err.status === 403) {
          setSummary(c.denied);
        } else if (err.status === 429) {
          setSummary(c.rate);
        } else {
          setSummary(c.unavailable);
        }
      } else {
        setSummary(c.unavailable);
      }
      setAttempt((value) => value + 1);
      setState("idle");
    } finally {
      inFlight.current = false;
    }
  }

  if (state === "created") {
    return (
      <div className="register-success" role="status" aria-live="polite">
        <p>{c.created}</p>
        <div className="register-actions">
          <Link href="/learner" className="u-btn p">{c.goLearner}</Link>
          <Link href="/login" className="u-btn s">{c.backLogin}</Link>
        </div>
      </div>
    );
  }

  const invalid = Boolean(summary) || Object.keys(fieldErrors).length > 0;

  return (
    <form method="post" noValidate onSubmit={onSubmit} className="u-col register-form" aria-busy={state === "pending" || undefined}>
      <FormErrorFocus attempt={attempt} invalid={invalid} message={summary}>
        <fieldset disabled={!hydrated || state !== "idle"} className="u-col register-fieldset">
          <legend className="u-sr">{c.legend}</legend>

          <label className="u-field" htmlFor="reg-name">
            {c.name}
            <input
              id="reg-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              maxLength={255}
              className="u-input"
              aria-invalid={fieldErrors.name ? "true" : undefined}
              aria-describedby={fieldErrors.name ? "reg-name-error" : undefined}
            />
            {fieldErrors.name && <span id="reg-name-error" className="u-help err">{fieldErrors.name}</span>}
          </label>

          <label className="u-field" htmlFor="reg-email">
            {c.email}
            <input
              id="reg-email"
              name="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              required
              maxLength={255}
              className="u-input"
              aria-invalid={fieldErrors.email ? "true" : undefined}
              aria-describedby={fieldErrors.email ? "reg-email-error" : undefined}
            />
            {fieldErrors.email && <span id="reg-email-error" className="u-help err">{fieldErrors.email}</span>}
          </label>

          <label className="u-field" htmlFor="reg-phone">
            {c.phone}
            <input
              id="reg-phone"
              name="phone"
              type="tel"
              dir="ltr"
              autoComplete="tel"
              maxLength={32}
              className="u-input"
              placeholder="+12125550199"
              aria-invalid={fieldErrors.phone ? "true" : undefined}
              aria-describedby={fieldErrors.phone ? "reg-phone-error" : undefined}
            />
            {fieldErrors.phone && <span id="reg-phone-error" className="u-help err">{fieldErrors.phone}</span>}
          </label>

          <label className="u-field" htmlFor="reg-password">
            {c.password}
            <input
              id="reg-password"
              name="password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={4096}
              className="u-input"
              aria-invalid={fieldErrors.password ? "true" : undefined}
              aria-describedby={fieldErrors.password ? "reg-password-error" : undefined}
            />
            {fieldErrors.password && <span id="reg-password-error" className="u-help err">{fieldErrors.password}</span>}
          </label>

          <label className="u-field" htmlFor="reg-password-confirm">
            {c.confirm}
            <input
              id="reg-password-confirm"
              name="password_confirmation"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={4096}
              className="u-input"
              aria-invalid={fieldErrors.password_confirmation ? "true" : undefined}
              aria-describedby={fieldErrors.password_confirmation ? "reg-password-confirm-error" : undefined}
            />
            {fieldErrors.password_confirmation && <span id="reg-password-confirm-error" className="u-help err">{fieldErrors.password_confirmation}</span>}
          </label>

          <label className="u-field" htmlFor="reg-timezone">
            {c.timezone}
            <select
              id="reg-timezone"
              name="timezone"
              defaultValue=""
              className="u-input"
              aria-invalid={fieldErrors.timezone ? "true" : undefined}
              aria-describedby={fieldErrors.timezone ? "reg-timezone-error" : undefined}
            >
              <option value="">{c.tzDefault}</option>
              {TIMEZONES.filter(Boolean).map((tz) => (
                <option key={tz} value={tz} dir="ltr">{tz}</option>
              ))}
            </select>
            {fieldErrors.timezone && <span id="reg-timezone-error" className="u-help err">{fieldErrors.timezone}</span>}
          </label>

          <p className="u-t" style={{ fontSize: "0.9rem", color: "var(--tx-muted)", margin: "4px 0" }}>{c.adultNotice}</p>

          <button type="button" className="u-btn s" aria-pressed={show} onClick={() => setShow((v) => !v)}>
            {show ? c.hide : c.show}
          </button>
          <button type="submit" className="u-btn p">
            {state === "pending" ? c.busy : c.submit}
          </button>
        </fieldset>
      </FormErrorFocus>
    </form>
  );
}
