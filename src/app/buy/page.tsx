'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useUser } from '@/firebase';
import { Input } from '@/components/ui/input';
import { validatePromo, workerErrorMessage, type PromoResult } from '@/lib/worker';
import {
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Headset,
  Loader2,
  MessageCircle,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  TicketPercent,
  UserCheck,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

const FEATURES = [
  {
    icon: UserCheck,
    title: 'مساعد بشري معاك',
    text: 'شخص حقيقي يدير معاك المنصة لمدة 30 يوماً كاملة.',
  },
  {
    icon: Users,
    title: 'إعداد الطلاب والمجموعات',
    text: 'مساعدة في تجهيز الطلاب والمجموعات وتسجيل الحضور من أول يوم.',
  },
  {
    icon: ReceiptText,
    title: 'متابعة الرسوم والتحصيل',
    text: 'متابعة الرسوم والتحصيل معاك خطوة بخطوة من غير لخبطة.',
  },
  {
    icon: Headset,
    title: 'دعم مباشر عبر واتساب',
    text: 'تواصل مباشر طوال فترة الاشتراك لأي سؤال أو تعديل.',
  },
];

const STEPS = [
  { icon: ClipboardList, title: 'اختر الباقة', text: 'راجع المميزات والسعر، وطبّق البرومو كود لو عندك واحد.' },
  { icon: Wallet, title: 'ادفع بالمحفظة', text: 'الدفع بالمحفظة الإلكترونية في خطوة واحدة آمنة.' },
  { icon: Zap, title: 'تفعيل تلقائي', text: 'الباقة تتفعّل تلقائياً على حسابك بعد تأكيد الدفع.' },
];

export default function BuyPage() {
  const { user } = useUser();
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState<PromoResult | null>(null);
  const [promoError, setPromoError] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);

  const applyPromo = async () => {
    if (!promoInput.trim() || promoBusy) return;
    setPromoBusy(true);
    setPromoError('');
    try {
      setPromo(await validatePromo(promoInput, user?.uid));
    } catch (e) {
      setPromo(null);
      setPromoError(workerErrorMessage(e));
    } finally {
      setPromoBusy(false);
    }
  };

  const finalAmount = promo ? promo.amount : 100;

  return (
    <div className="relative mx-auto w-full max-w-6xl px-4 py-6 sm:py-10">
      {/* خلفية زخرفية خفيفة */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(37,99,235,0.14),transparent_70%)]"
      />

      <Button
        asChild
        variant="outline"
        className="h-11 w-fit rounded-full border-border/70 bg-background/80 px-5 font-black shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:shadow"
      >
        <Link href="/plans">
          <ArrowRight className="ms-2 h-4 w-4" />
          الرجوع للباقات
        </Link>
      </Button>

      {/* الترويسة */}
      <header className="mx-auto mt-8 max-w-2xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue-600/20 bg-blue-600/10 px-4 py-1.5 text-sm font-black text-blue-700 dark:text-blue-300">
          <Sparkles className="h-4 w-4" />
          باقة المساعد البشري
        </span>
        <h1 className="mt-4 text-3xl font-black leading-tight tracking-tight sm:text-5xl">
          حد يدير معاك المنصة،
          <span className="bg-gradient-to-l from-blue-600 to-cyan-500 bg-clip-text text-transparent"> وانت ركّز في التدريس</span>
        </h1>
        <p className="mt-4 text-base font-bold leading-8 text-muted-foreground sm:text-lg">
          كل مميزات المنصة مجاناً، والباقة دي بتضيف مساعداً بشرياً يجهّز معاك الطلاب والمجموعات ويتابع الحضور والرسوم.
        </p>
      </header>

      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        {/* المميزات والخطوات */}
        <section className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <article
                key={feature.title}
                className="group rounded-3xl border border-border/70 bg-card p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-600/30 hover:shadow-xl hover:shadow-blue-600/5"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-600/20 transition group-hover:scale-105">
                  <feature.icon className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-black">{feature.title}</h2>
                <p className="mt-1.5 font-bold leading-7 text-muted-foreground">{feature.text}</p>
              </article>
            ))}
          </div>

          <div className="rounded-3xl border border-border/70 bg-card p-5 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 text-xl font-black">
              <BadgeCheck className="h-6 w-6 text-blue-600" />
              الشراء بيتم في 3 خطوات
            </h2>
            <ol className="mt-5 grid gap-5 sm:grid-cols-3">
              {STEPS.map((step, index) => (
                <li key={step.title} className="relative">
                  <span className="absolute -top-1 end-0 text-4xl font-black tabular-nums text-blue-600/10">
                    {index + 1}
                  </span>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600/10 text-blue-700 dark:text-blue-300">
                    <step.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 font-black">{step.title}</h3>
                  <p className="mt-1 text-sm font-bold leading-6 text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>

          <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-black text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> دفع آمن بالمحفظة
            </li>
            <li className="flex items-center gap-1.5">
              <Zap className="h-4 w-4 text-amber-500" /> تفعيل تلقائي بعد التأكيد
            </li>
            <li className="flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 text-blue-600" /> اشتراك 30 يوماً
            </li>
          </ul>
        </section>

        {/* بطاقة السعر والشراء */}
        <aside className="overflow-hidden rounded-[2rem] border border-blue-950/10 bg-card shadow-2xl shadow-blue-950/10 lg:sticky lg:top-6">
          <div className="relative bg-gradient-to-bl from-blue-950 via-blue-800 to-cyan-600 p-6 text-white sm:p-7">
            <div
              aria-hidden
              className="pointer-events-none absolute -left-10 -top-10 h-36 w-36 rounded-full bg-white/10 blur-2xl"
            />
            <p className="relative flex items-center gap-2 font-black text-cyan-100">
              <UserCheck className="h-5 w-5" />
              باقة المساعد البشري
            </p>
            <div className="relative mt-4 flex flex-wrap items-end gap-x-2 gap-y-1">
              {promo && (
                <span className="pb-1.5 text-2xl font-black tabular-nums text-white/60 line-through">100</span>
              )}
              <span className="text-6xl font-black leading-none tabular-nums">{finalAmount}</span>
              <span className="pb-1 font-black text-cyan-100">ج.م / 30 يوماً</span>
            </div>
            {promo ? (
              <p className="relative mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-sm font-black text-emerald-100">
                <CheckCircle2 className="h-4 w-4" />
                خصم {promo.percent}% مطبّق على السعر
              </p>
            ) : (
              <p className="relative mt-3 text-sm font-bold text-cyan-100/90">
                سعر واحد واضح، من غير رسوم مخفية.
              </p>
            )}
          </div>

          <div className="space-y-5 p-6 sm:p-7">
            <div className="rounded-2xl border-2 border-dashed border-blue-600/25 bg-blue-600/[0.03] p-4">
              <p className="mb-2.5 flex items-center gap-2 font-black">
                <TicketPercent className="h-5 w-5 text-blue-600" />
                عندك برومو كود؟
              </p>
              <div className="flex gap-2">
                <Input
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') applyPromo();
                  }}
                  placeholder="اكتب البرومو كود"
                  dir="ltr"
                  className="h-12 rounded-xl bg-background text-center font-black"
                />
                <Button
                  type="button"
                  onClick={applyPromo}
                  disabled={promoBusy || !promoInput.trim()}
                  className="h-12 shrink-0 rounded-xl px-6 font-black"
                >
                  {promoBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : 'تطبيق'}
                </Button>
              </div>
              {promo && (
                <p className="mt-2.5 flex items-center gap-1.5 font-black text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" />
                  تم تطبيق خصم {promo.percent}% — السعر بقى {promo.amount} ج.م
                </p>
              )}
              {promoError && <p className="mt-2.5 font-bold text-destructive">{promoError}</p>}
            </div>

            <div className="space-y-1.5 text-sm font-bold text-muted-foreground">
              <p className="flex items-center justify-between">
                <span>سعر الباقة</span>
                <span className="tabular-nums">100 ج.م</span>
              </p>
              {promo && (
                <p className="flex items-center justify-between text-emerald-600">
                  <span>خصم البرومو كود</span>
                  <span className="tabular-nums">-{100 - promo.amount} ج.م</span>
                </p>
              )}
              <p className="flex items-center justify-between border-t border-dashed border-border pt-2 text-base font-black text-foreground">
                <span>الإجمالي</span>
                <span className="tabular-nums">{finalAmount} ج.م</span>
              </p>
            </div>

            <Button
              asChild
              className="h-14 w-full gap-2 rounded-2xl bg-gradient-to-l from-blue-700 to-cyan-600 text-lg font-black shadow-lg shadow-blue-600/25 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-blue-600/30"
            >
              <Link href={promo ? `/pay?promo=${encodeURIComponent(promo.code)}` : '/pay'}>
                <Wallet className="h-5 w-5" />
                ادفع الآن بالمحفظة
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              className="h-14 w-full gap-2 rounded-2xl border-emerald-600/40 text-lg font-black text-emerald-700 transition hover:-translate-y-0.5 hover:bg-emerald-600/5 dark:text-emerald-300"
            >
              <a
                href="https://wa.me/201550729858?text=%D8%A3%D9%87%D9%84%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D9%8A%D8%AF%20%D8%B4%D8%B1%D8%A7%D8%A1%20%D8%A8%D8%A7%D9%82%D8%A9%20%D8%A7%D9%84%D9%85%D8%B3%D8%A7%D8%B9%D8%AF%20%D8%A7%D9%84%D8%A8%D8%B4%D8%B1%D9%8A%20%D9%81%D9%8A%20%D9%85%D9%86%D8%B5%D8%A9%20%D8%A7%D9%84%D8%AD%D8%B6%D9%88%D8%B1"
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="h-5 w-5" />
                اشتري عبر واتساب
              </a>
            </Button>

            <p className="flex items-center justify-center gap-2 text-center text-sm font-bold text-muted-foreground">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              الدفع بالمحفظة الإلكترونية والتفعيل تلقائي بعد التأكيد
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
