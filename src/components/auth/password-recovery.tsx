"use client";
import { useState } from "react";
import { Alert, Button, Card, TextField } from "@/components/ui/primitives";
import { readCsrfCookie } from "@/lib/api/browser-session";
import type { Locale } from "@/lib/preferences/display";

const copy = {
  ar: {
    forgotTitle: "استعادة كلمة المرور",
    forgotSub: "أدخل بريدك الإلكتروني لتلقي تعليمات إعادة تعيين كلمة المرور.",
    resetTitle: "إعادة تعيين كلمة المرور",
    resetSub: "أدخل رمز التحقق وكلمة المرور الجديدة.",
    email: "البريد الإلكتروني",
    token: "رمز التحقق (Token)",
    password: "كلمة المرور الجديدة",
    confirmPassword: "تأكيد كلمة المرور الجديدة",
    submitForgot: "إرسال رابط الاستعادة",
    submitReset: "إعادة تعيين كلمة المرور",
    successForgot: "إذا كان البريد مسجلاً، فقد تم إرسال تعليمات الاستعادة.",
    successReset: "تم تغيير كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.",
    backToLogin: "العودة لتسجيل الدخول",
    passwordsMismatch: "كلمتا المرور غير متطابقتين.",
    expiredToken: "انتهت صلاحية رمز الاستعادة أو تم استخدامه مسبقاً.",
    invalidToken: "رمز التحقق غير صالح أو البريد الإلكتروني غير مطابق.",
    rateLimited: "تم تجاوز الحد المسموح من المحاولات. يرجى المحاولة لاحقاً.",
  },
  en: {
    forgotTitle: "Password Recovery",
    forgotSub: "Enter your email address to receive password reset instructions.",
    resetTitle: "Reset Password",
    resetSub: "Enter your verification token and new password.",
    email: "Email address",
    token: "Verification Token",
    password: "New Password",
    confirmPassword: "Confirm New Password",
    submitForgot: "Send Reset Link",
    submitReset: "Reset Password",
    successForgot: "If your email is registered, reset instructions have been sent.",
    successReset: "Password successfully reset. You can now sign in.",
    backToLogin: "Back to sign in",
    passwordsMismatch: "Passwords do not match.",
    expiredToken: "Password reset token has expired or already been used.",
    invalidToken: "Invalid verification token or email address.",
    rateLimited: "Too many requests. Please try again later.",
  },
} as const;

export function PasswordRecovery({ locale, mode, initialToken }: { locale: Locale; mode: "forgot" | "reset"; initialToken?: string }) {
  const c = copy[locale];
  const [email, setEmail] = useState("");
  const [token, setToken] = useState(initialToken ?? "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    if (mode === "reset" && password !== confirmPassword) {
      setError(c.passwordsMismatch);
      setLoading(false);
      return;
    }

    try {
      let csrf = "";
      try { csrf = readCsrfCookie(document.cookie); } catch {}
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Accept-Language": locale,
        "Idempotency-Key": `usayd-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      };
      if (csrf) headers["X-XSRF-TOKEN"] = csrf;

      const endpoint = mode === "forgot" ? "/api/v1/auth/password/forgot" : "/api/v1/auth/password/reset";
      const body = mode === "forgot"
        ? { email }
        : { email, token, password, password_confirmation: confirmPassword };

      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        credentials: "same-origin",
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => null);
        const code = json?.code || "";
        const status = res.status;

        if (status === 410 || code === "PASSWORD_RESET_TOKEN_EXPIRED") {
          throw new Error(c.expiredToken);
        }
        if (status === 422 || code === "PASSWORD_RESET_TOKEN_INVALID") {
          throw new Error(c.invalidToken);
        }
        if (status === 429 || code === "RATE_LIMITED") {
          throw new Error(c.rateLimited);
        }
        throw new Error(json?.detail || json?.message || `Request failed with status ${status}`);
      }

      setSuccess(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card style={{ maxWidth: "480px", margin: "2rem auto", padding: "2rem" }}>
      <header style={{ marginBottom: "1.5rem" }}>
        <h1 className="u-h1">{mode === "forgot" ? c.forgotTitle : c.resetTitle}</h1>
        <p className="u-bs u-muted">{mode === "forgot" ? c.forgotSub : c.resetSub}</p>
      </header>

      {error && <div style={{ marginBottom: "1rem" }}><Alert tone="err" title={error} icon="!" /></div>}
      {success && <div style={{ marginBottom: "1rem" }}><Alert tone="ok" title={mode === "forgot" ? c.successForgot : c.successReset} icon="✓" /></div>}

      {!success && (
        <form onSubmit={handleSubmit} className="u-portal-stack" style={{ gap: "1rem" }}>
          <TextField
            id="email"
            label={c.email}
            type="email"
            required
            value={email}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />

          {mode === "reset" && (
            <>
              <TextField
                id="token"
                label={c.token}
                type="text"
                required
                value={token}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setToken(e.target.value)}
              />
              <TextField
                id="password"
                label={c.password}
                type="password"
                required
                value={password}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
              />
              <TextField
                id="confirmPassword"
                label={c.confirmPassword}
                type="password"
                required
                value={confirmPassword}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setConfirmPassword(e.target.value)}
              />
            </>
          )}

          <Button type="submit" variant="primary" style={{ width: "100%", marginTop: "0.5rem" }} disabled={loading}>
            {loading ? "..." : (mode === "forgot" ? c.submitForgot : c.submitReset)}
          </Button>
        </form>
      )}

      <div style={{ marginTop: "1.5rem", textAlign: "center" }}>
        <a href="/login" className="u-link">{c.backToLogin}</a>
      </div>
    </Card>
  );
}
