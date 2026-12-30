import { PortalFrame, portalMeta } from "@/components/portal/portal-frame";
import { EducationalChat } from "@/components/chat/educational-chat";
import { readDisplayPreferences } from "@/lib/preferences/server";
import "@/styles/chat.css";

export const generateMetadata = async () =>
  portalMeta(
    (await readDisplayPreferences()).locale,
    ["الرسائل التعليمية", "Educational messages"],
    ["مراسلة آمنة ومقصورة على التعيين الدراسي المعتمد.", "Private messaging restricted to verified learning assignments."],
  );

export default async function Page() {
  const { locale, theme } = await readDisplayPreferences();
  return (
    <PortalFrame locale={locale} theme={theme} role="learner" currentPath="/learner/messages">
      <EducationalChat role="learner" locale={locale} />
    </PortalFrame>
  );
}
