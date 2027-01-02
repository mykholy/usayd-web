"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSessionClient } from "@/lib/api/browser-session";
import type { Locale } from "@/lib/preferences/display";

const copy = {
  ar: { idle: "تسجيل الخروج", busy: "جارٍ الخروج..." },
  en: { idle: "Sign out", busy: "Signing out..." },
} as const;

export function PortalLogoutButton({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    setBusy(true);
    try {
      await createBrowserSessionClient({ locale }).logout();
    } catch {
      // Redirect even if session is already expired so user can sign in cleanly.
    } finally {
      setBusy(false);
      router.push("/login");
    }
  }

  return (
    <button type="button" className="u-btn s sm" disabled={busy} onClick={() => void handleLogout()}>
      {busy ? copy[locale].busy : copy[locale].idle}
    </button>
  );
}
