"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { CheckoutReview } from "@/components/journey/checkout-review";
import { SubscriptionSummary } from "@/components/journey/subscription-summary";
import { Alert, Button, Card, SelectField } from "@/components/ui/primitives";
import { createIdempotencyKey, createMvpClient, type CheckoutQuote, type Market, type PricingPlan, type Subscription } from "@/lib/api/mvp-client";
import type { Locale } from "@/lib/preferences/display";
import { classifyPortalError, mapQuoteForReview, mapSubscriptionState, portalErrorMessage, toPanelKind } from "./portal-mappers";

const copy = {
  ar: { title: "الاشتراك والتسعير", sub: "اعرض اشتراكك واطلب عرض سعر.", offT: "الدفع غير مفعّل", offB: "عرض السعر للمراجعة فقط.", plan: "الباقة", market: "السوق", quote: "طلب عرض سعر من الخادم", sandbox: "تجربة الدفع التجريبي (Sandbox)", reload: "تحديث", noPlan: "لا توجد باقات.", ok: "تم تحديث عرض السعر.", sbOk: "تم إنشاء معاملة تجريبية بنجاح.", renew: "تجديد الاشتراك", cancelSub: "إلغاء الاشتراك", refund: "طلب استرداد", actOk: "تم تحديث حالة الاشتراك." },
  en: { title: "Subscription & pricing", sub: "Review your subscription and quote.", offT: "Checkout disabled", offB: "Quotes are for review only.", plan: "Plan", market: "Market", quote: "Request server quote", sandbox: "Start sandbox checkout", reload: "Reload", noPlan: "No plans available.", ok: "Server quote loaded.", sbOk: "Sandbox checkout session created.", renew: "Renew subscription", cancelSub: "Cancel subscription", refund: "Request refund", actOk: "Subscription updated." },
} as const;

export function LearnerSubscription({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [loading, setLoading] = useState(true), [subs, setSubs] = useState<Subscription[]>([]), [plans, setPlans] = useState<PricingPlan[]>([]), [markets, setMarkets] = useState<Market[]>([]);
  const [plan, setPlan] = useState(""), [market, setMarket] = useState(""), [tick, setTick] = useState(0), [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ kind: ReturnType<typeof classifyPortalError>; message: string } | null>(null);
  const [quote, setQuote] = useState<CheckoutQuote | null>(null), [qState, setQState] = useState<"empty" | "loading" | "ready" | "denied" | "offline" | "error">("empty");
  const [fb, setFb] = useState<{ tone: "ok" | "warn" | "err" | "lock"; message: string } | null>(null);
  const keyRef = useRef<{ sig: string; key: string } | null>(null);
  const reload = useCallback(() => { setLoading(true); setErr(null); setTick((k) => k + 1); }, []);
  useEffect(() => {
    let active = true; const cl = createMvpClient({ locale });
    void Promise.allSettled([cl.listSubscriptions(), cl.listPricing(), cl.listMarkets()]).then(([sr, pr, mr]) => {
      if (!active) return;
      if (sr.status === "fulfilled") setSubs(sr.value.data); else { setSubs([]); setErr({ kind: classifyPortalError(sr.reason), message: portalErrorMessage(locale, sr.reason) }); }
      if (pr.status === "fulfilled") { setPlans(pr.value.data); setPlan((cur) => cur || pr.value.data[0]?.code || ""); }
      if (mr.status === "fulfilled") { setMarkets(mr.value.data); setMarket((cur) => cur || mr.value.data[0]?.code || ""); }
      setLoading(false);
    });
    return () => { active = false; };
  }, [locale, tick]);
  async function onQuote(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!plan) { setFb({ tone: "warn", message: c.noPlan }); return; }
    const sig = `${plan}|${market}`; if (!keyRef.current || keyRef.current.sig !== sig) keyRef.current = { sig, key: createIdempotencyKey() };
    setQState("loading"); setFb(null);
    try {
      const r = await createMvpClient({ locale }).createCheckoutQuote({ plan_code: plan, market_code: market || undefined }, keyRef.current.key);
      keyRef.current = null; setQuote(r); setQState("ready"); setFb({ tone: "ok", message: c.ok });
    } catch (e2) { const k = toPanelKind(classifyPortalError(e2)); setQuote(null); setQState(k); setFb({ tone: k === "denied" ? "lock" : "err", message: portalErrorMessage(locale, e2) }); }
  }
  async function onSandbox() {
    if (!plan) return;
    setBusy(true); setFb(null);
    try {
      const r = await createMvpClient({ locale }).createSandboxCheckout({ plan_code: plan, market_code: market || undefined }, createIdempotencyKey());
      setFb({ tone: "ok", message: `${c.sbOk} (#${r.transaction_id} · ${r.status})` });
    } catch (e) { const k = toPanelKind(classifyPortalError(e)); setFb({ tone: k === "denied" ? "lock" : "err", message: portalErrorMessage(locale, e) }); }
    finally { setBusy(false); }
  }
  async function onSubAction(op: "renew" | "cancel" | "refund") {
    const id = subs[0]?.id; if (!id) return;
    setBusy(true); setFb(null);
    try {
      const cl = createMvpClient({ locale }), key = createIdempotencyKey();
      if (op === "renew") await cl.renewSubscription(id, key);
      else if (op === "cancel") await cl.cancelSubscription(id, key);
      else await cl.requestSubscriptionRefund(id, key);
      setFb({ tone: "ok", message: c.actOk }); setTick((k) => k + 1);
    } catch (e) { setFb({ tone: "err", message: portalErrorMessage(locale, e) }); } finally { setBusy(false); }
  }

  const subState = loading ? { kind: "loading" as const } : err ? { kind: toPanelKind(err.kind) } : mapSubscriptionState(locale, subs[0] ?? null, plans);
  const mapped = quote ? mapQuoteForReview(quote, locale, plans.find((p) => p.code === quote.plan_code)?.name) : null;
  const revState = qState === "ready" ? (mapped ? { kind: "ready" as const, quote: mapped } : { kind: "error" as const }) : { kind: qState };

  return <div className="u-portal-stack">
    <header className="u-portal-header"><h1 className="u-h1">{c.title}</h1><p className="u-bs u-muted">{c.sub}</p></header>
    <Alert tone="warn" title={c.offT} icon="ℹ"><p className="u-bs">{c.offB}</p></Alert>
    {err && <Alert tone={toPanelKind(err.kind) === "denied" ? "lock" : "err"} title={err.message} icon="!" />}
    {fb && <Alert tone={fb.tone} title={fb.message} icon={fb.tone === "ok" ? "✓" : "!"} />}
    <div className="u-split">
      <div className="u-portal-stack">
        <SubscriptionSummary locale={locale} state={subState} />
        {subs[0] && <Card className="u-portal-card-wrap"><div className="u-portal-actions">
          <Button variant="primary" busy={busy} onClick={() => void onSubAction("renew")}>{c.renew}</Button>
          <Button variant="secondary" busy={busy} onClick={() => void onSubAction("refund")}>{c.refund}</Button>
          <Button variant="danger" busy={busy} onClick={() => void onSubAction("cancel")}>{c.cancelSub}</Button>
        </div></Card>}
        <Card className="u-portal-card-wrap"><form className="u-portal-quote-form" onSubmit={(e) => void onQuote(e)}>
          <SelectField label={c.plan} value={plan} onChange={(e) => setPlan(e.target.value)} disabled={loading || !plans.length}>
            {!plans.length && <option value="">—</option>}{plans.map((p) => <option key={`${p.code}-${p.market_code}`} value={p.code}>{p.name} ({p.currency_code})</option>)}
          </SelectField>
          <SelectField label={c.market} value={market} onChange={(e) => setMarket(e.target.value)} disabled={loading || !markets.length}>
            {!markets.length && <option value="">—</option>}{markets.map((m) => <option key={m.code} value={m.code}>{locale === "ar" ? m.name_ar : m.name_en}</option>)}
          </SelectField>
          <div className="u-portal-actions">
            <Button type="submit" variant="primary" busy={qState === "loading"} disabled={!plans.length}>{c.quote}</Button>
            <Button type="button" variant="secondary" busy={busy} disabled={!plans.length} onClick={() => void onSandbox()}>{c.sandbox}</Button>
            <Button type="button" variant="secondary" onClick={reload}>{c.reload}</Button>
          </div>
        </form></Card>
      </div>
      <CheckoutReview locale={locale} state={revState} />
    </div>
  </div>;
}
