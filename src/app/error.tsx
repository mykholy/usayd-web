"use client";

import { useLayoutLocale } from "@/components/layout/locale-context";

const copy = {
  ar: { title: "تعذر تحميل الصفحة", detail: "يرجى إعادة المحاولة.", retry: "أعد المحاولة" },
  en: { title: "We couldn't load this page", detail: "Please try again.", retry: "Retry" },
} as const;

// Never expose exception messages or stack traces to the browser UI.
export default function ErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const text = copy[useLayoutLocale()];
  return <main className="availability"><section className="u-card" role="alert">
    <h1 className="u-h1">{text.title}</h1><p className="u-b">{text.detail}</p>
    <button type="button" className="u-btn p" onClick={reset}>{text.retry}</button>
  </section></main>;
}
