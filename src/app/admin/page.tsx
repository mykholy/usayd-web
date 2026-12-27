import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { AdminConsole } from "@/components/portal/admin-console";
import { readDisplayPreferences } from "@/lib/preferences/server";
export const generateMetadata = async () => portalMeta((await readDisplayPreferences()).locale, ["لوحة عمليات الإدارة", "Admin operations console"], ["إدارة أعلام الميزات ومقاييس الصفوف.", "Feature flags and queue metrics console."]);
export default async function Page() { const { locale, theme } = await readDisplayPreferences(); return <PortalFrame locale={locale} theme={theme} role="admin" currentPath="/admin"><AdminConsole locale={locale} /></PortalFrame>; }
