import { readDisplayPreferences } from "@/lib/preferences/server";
import { PasswordRecovery } from "@/components/auth/password-recovery";
import { AuthShell } from "@/components/layout/shells";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { locale } = await readDisplayPreferences();
  const sp = await searchParams;
  return (
    <AuthShell locale={locale}>
      <PasswordRecovery locale={locale} mode="reset" initialToken={sp.token} />
    </AuthShell>
  );
}
