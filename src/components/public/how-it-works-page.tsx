import Link from "next/link";
import type { Locale } from "@/lib/preferences/display";
import "../../styles/public-pages.css";

type HowItWorksPageProps = {
  locale: Locale;
};

const copy = {
  ar: {
    eyebrow: "كيف تعمل الأكاديمية",
    title: "رحلتك في تعلم القرآن والعربية",
    subtitle: "خطوات بسيطة ومنهجية واضحة تبدأ باختيار المسار وتستمر بالتلاوة والمتابعة المستمرة.",
    step1Title: "1. اختيار المسار وتحديد المستوى",
    step1Desc: "اختر البرنامج المناسب لأهدافك (حفظ القرآن، التجويد، أو قواعد العربية) وحدد وقتك المناسب.",
    step2Title: "2. التواصل مع المعلم المرخص",
    step2Desc: "احجز جلساتك الفردية مع نخبة من المعلمين المعتمدين عبر قاعاتنا التفاعلية المخصصة.",
    step3Title: "3. المتابعة وتقارير التقدم",
    step3Desc: "احصل على تقارير تفصيلية بعد كل درس ومتابعة مستمرة لخطة الحفظ والتلاوة.",
    cta: "انضم لقائمة الانتظار",
  },
  en: {
    eyebrow: "How It Works",
    title: "Your Journey in Quran & Arabic",
    subtitle: "Simple steps and a structured methodology starting from track selection to ongoing recitation and progress.",
    step1Title: "1. Choose Your Path & Level",
    step1Desc: "Select the program fitting your goals (Quran Memorization, Tajweed, or Arabic Grammar) and preferred schedule.",
    step2Title: "2. Connect with Certified Tutors",
    step2Desc: "Book one-on-one live sessions with certified teachers through our custom interactive classrooms.",
    step3Title: "3. Progress Tracking & Reports",
    step3Desc: "Receive detailed lesson reports and continuous tracking for your memorization and recitation plan.",
    cta: "Join the Waitlist",
  },
} as const;

export function HowItWorksPage({ locale }: HowItWorksPageProps) {
  const c = copy[locale];
  return (
    <div className="public-page">
      <div className="public-hero">
        <p className="public-eyebrow">{c.eyebrow}</p>
        <h1 className="public-title">{c.title}</h1>
        <p className="public-subtitle">{c.subtitle}</p>
      </div>

      <div className="public-grid" style={{ marginTop: "40px" }}>
        <div className="public-card">
          <div>
            <h2>{c.step1Title}</h2>
            <p>{c.step1Desc}</p>
          </div>
        </div>
        <div className="public-card">
          <div>
            <h2>{c.step2Title}</h2>
            <p>{c.step2Desc}</p>
          </div>
        </div>
        <div className="public-card">
          <div>
            <h2>{c.step3Title}</h2>
            <p>{c.step3Desc}</p>
          </div>
        </div>
      </div>

      <div style={{ textAlign: "center", marginTop: "40px" }}>
        <Link href="/register" className="public-cta">{c.cta}</Link>
      </div>
    </div>
  );
}
