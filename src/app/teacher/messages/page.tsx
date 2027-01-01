import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { EducationalChat } from "@/components/chat/educational-chat";
import { readDisplayPreferences } from "@/lib/preferences/server";
import "@/styles/chat.css";

export const generateMetadata = async () =>
  portalMeta(
    (await readDisplayPreferences()).locale,
    ["رسائل المعلم", "Teacher messages"],
    ["مراسلة آمنة مع المتعلمين المعينين فقط.", "Private messaging restricted to assigned learners only."],
  );

export default async function Page() {
  const { locale, theme } = await readDisplayPreferences();
  return (
    <PortalFrame locale={locale} theme={theme} role="teacher" currentPath="/teacher/messages">
      <EducationalChat role="teacher" locale={locale} />
    </PortalFrame>
  );
}
