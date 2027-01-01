import type { Locale } from "@/lib/preferences/display";
import "../../styles/public-pages.css";

type FaqPageProps = {
  locale: Locale;
};

const copy = {
  ar: {
    eyebrow: "الأسئلة الشائعة والدعم",
    title: "كل ما تحتاج معرفته عن الأكاديمية",
    subtitle: "إجابات واضحة لأبرز الأسئلة حول الحصص، المعلمين، والباقات.",
    faqs: [
      {
        q: "كيف تتم الحصص الدراسية؟",
        a: "تتم الحصص عبر جلسات تفاعلية مباشرة فردية (One-on-one) عبر قاعة دراسية رقمية مجهزة بأدوات التلاوة والمتابعة.",
      },
      {
        q: "من هم المعلمون في أكاديمية أُسَيْد؟",
        a: "نخبة من المعلمين المعتمدين ذوي الإجازات المتصلة في القراءات وخبرة واسعة في تدريس القرآن الكريم وعلوم اللغة العربية.",
      },
      {
        q: "كيف يمكنني البدء؟",
        a: "يمكنك التسجيل في المنصة واستكشاف البرامج المتاحة والانضمام لقائمة الانتظار لتبدأ رحلتك التعليمية فور إطلاق الحجز.",
      },
    ],
  },
  en: {
    eyebrow: "FAQ & Support",
    title: "Everything You Need to Know",
    subtitle: "Clear answers to top questions regarding sessions, teachers, and pricing plans.",
    faqs: [
      {
        q: "How are classes conducted?",
        a: "Classes are conducted through live, one-on-one interactive sessions via our dedicated digital classroom equipped with recitation and tracking tools.",
      },
      {
        q: "Who are the teachers at Usayd Academy?",
        a: "Certified instructors with verified Ijazat in Quranic recitation and extensive experience teaching the Quran and Arabic language.",
      },
      {
        q: "How can I get started?",
        a: "You can register on the platform, explore available programs, and join the waitlist to begin your learning journey as soon as bookings open.",
      },
    ],
  },
} as const;

export function FaqPage({ locale }: FaqPageProps) {
  const c = copy[locale];
  return (
    <div className="public-page">
      <div className="public-hero">
        <p className="public-eyebrow">{c.eyebrow}</p>
        <h1 className="public-title">{c.title}</h1>
        <p className="public-subtitle">{c.subtitle}</p>
      </div>

      <div className="faq-list" style={{ marginTop: "40px" }}>
        {c.faqs.map((faq, idx) => (
          <div key={idx} className="faq-item">
            <h2 className="faq-question">{faq.q}</h2>
            <p className="faq-answer">{faq.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
