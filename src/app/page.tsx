'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BarChart3,
  CalendarCheck,
  ClipboardList,
  Eye,
  GraduationCap,
  LogIn,
  MessageSquareText,
  Sparkles,
  Star,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';

import { useUser } from '@/firebase';
import { useAppConfig } from '@/hooks/use-app-config';
import { Button } from '@/components/ui/button';
import { WORKER_BASE_URL } from '@/lib/worker';

interface PublicStats {
  users: number;
  visitors: number;
  reviewsCount: number;
  ratingAvg: number | null;
  reviews: { name: string; rating: number; comment: string }[];
}

const nf = new Intl.NumberFormat('ar-EG-u-nu-latn');
const fmt = (n: number) => nf.format(n);

const FEATURES = [
  { icon: ClipboardList, title: 'حضور وغياب', desc: 'تسجيل سريع بالبحث أو QR ومتابعة فورية.' },
  { icon: Users, title: 'طلاب ومجموعات', desc: 'بيانات كاملة وأرشفة وبحث في ثوانٍ.' },
  { icon: Wallet, title: 'مدفوعات ومحفظة', desc: 'تحصيل مصاريف ومتأخرات وبوابة ولي أمر.' },
  { icon: BarChart3, title: 'تقارير وامتحانات', desc: 'نتائج وتحليلات شهرية لكل طالب.' },
  { icon: Sparkles, title: 'مساعد ذكي', desc: 'تحليل طلاب وصياغة رسائل وأسئلة امتحان.' },
  { icon: MessageSquareText, title: 'تواصل أولياء الأمور', desc: 'رسائل واتساب جاهزة وتنبيهات غياب.' },
];

export default function LandingPage() {
  const { user } = useUser();
  const { config } = useAppConfig();
  const [stats, setStats] = useState<PublicStats | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`${WORKER_BASE_URL}/public-stats`)
      .then((r) => r.json())
      .then((d) => {
        if (alive && d?.ok) setStats(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const statCards = [
    { icon: Users, label: 'مستخدمو المنصة', value: stats ? fmt(stats.users) : '—' },
    { icon: Eye, label: 'زوار المنصة', value: stats ? fmt(stats.visitors) : '—' },
    {
      icon: Star,
      label: 'متوسط التقييم',
      value: stats?.ratingAvg ? `${fmt(stats.ratingAvg)} / 5` : 'لا تقييمات بعد',
    },
    { icon: MessageSquareText, label: 'عدد التقييمات', value: stats ? fmt(stats.reviewsCount) : '—' },
  ];

  return (
    <div className="min-h-screen bg-background font-body text-foreground" dir="rtl">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] w-full max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-700 to-sky-500 text-white shadow-lg">
              <GraduationCap className="h-6 w-6" />
            </span>
            <span className="text-2xl font-black tracking-tight">{config.appName}</span>
          </Link>
          <div className="mr-auto flex items-center gap-2">
            {user ? (
              <Button asChild className="h-11 rounded-xl px-5 font-black shadow-lg shadow-primary/25">
                <Link href="/dashboard">
                  لوحة التحكم <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" className="h-11 rounded-xl px-4 font-black">
                  <Link href="/login">
                    <LogIn className="h-4 w-4" /> تسجيل الدخول
                  </Link>
                </Button>
                <Button asChild className="h-11 rounded-xl px-5 font-black shadow-lg shadow-primary/25">
                  <Link href="/signup">
                    <UserPlus className="h-4 w-4" /> حساب جديد مجاناً
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="sidebar-navy text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 sm:py-24">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-black text-sky-200">
            <Sparkles className="h-4 w-4" /> كل المميزات مجاناً، والمدفوع مساعد بشري بس
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-black leading-tight sm:text-6xl">
            إدارة الحضور والطلاب والمدفوعات من مكان واحد
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg font-semibold leading-relaxed text-blue-100/85">
            منصة المعلم المتكاملة: حضور وغياب، مصاريف ومتأخرات، امتحانات وتقارير، بوابة ولي أمر،
            ومساعد ذكي — بتحكم كامل في حسابك.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Button
              asChild
              className="h-14 rounded-2xl bg-white px-9 text-lg font-black text-blue-900 shadow-xl hover:bg-blue-50"
            >
              <Link href={user ? '/dashboard' : '/signup'}>
                {user ? 'ادخل لوحة التحكم' : 'ابدأ مجاناً الآن'} <ArrowLeft className="h-5 w-5" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-14 rounded-2xl border-white/30 bg-transparent px-9 text-lg font-black text-white hover:bg-white/10 hover:text-white"
            >
              <Link href="/plans">شوف الباقات</Link>
            </Button>
          </div>

          <div className="mx-auto mt-14 grid max-w-4xl grid-cols-2 gap-4 lg:grid-cols-4">
            {statCards.map((card) => (
              <div
                key={card.label}
                className="rounded-3xl border border-white/15 bg-white/[0.07] p-5 backdrop-blur"
              >
                <card.icon className="mx-auto h-7 w-7 text-sky-300" />
                <p className="mt-2 text-3xl font-black tabular-nums">{card.value}</p>
                <p className="mt-1 text-sm font-bold text-blue-100/75">{card.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 className="text-center text-3xl font-black sm:text-4xl">كل اللي تحتاجه في مكان واحد</h2>
        <p className="mx-auto mt-3 max-w-2xl text-center font-semibold text-muted-foreground">
          الباقة المجانية فيها تحكم كامل وكل المميزات، ولو عايز حد يدير معاك فيه مساعد بشري.
        </p>
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="app-card app-card-hover p-7">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-700 dark:text-sky-300">
                <feature.icon className="h-7 w-7" />
              </span>
              <h3 className="mt-4 text-xl font-black">{feature.title}</h3>
              <p className="mt-1.5 font-semibold leading-relaxed text-muted-foreground">{feature.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-border/60 bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="flex items-center justify-center gap-2 text-center text-3xl font-black">
            <Star className="h-7 w-7 fill-amber-400 text-amber-400" /> تقييمات المستخدمين
          </h2>
          {stats && stats.reviews.length > 0 ? (
            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {stats.reviews.map((review, i) => (
                <figure key={i} className="app-card p-6">
                  <div className="flex items-center gap-1" aria-label={`تقييم ${review.rating} من 5`}>
                    {Array.from({ length: 5 }).map((_, s) => (
                      <Star
                        key={s}
                        className={
                          s < review.rating
                            ? 'h-5 w-5 fill-amber-400 text-amber-400'
                            : 'h-5 w-5 text-muted-foreground/40'
                        }
                      />
                    ))}
                  </div>
                  <blockquote className="mt-3 font-semibold leading-relaxed">{review.comment}</blockquote>
                  <figcaption className="mt-4 flex items-center gap-2 font-black">
                    <UserCheck className="h-5 w-5 text-primary" /> {review.name}
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <p className="mx-auto mt-8 max-w-xl text-center font-semibold text-muted-foreground">
              لسه مفيش تقييمات منشورة. أول تقييمات حقيقية من المستخدمين هتظهر هنا.
            </p>
          )}
          <div className="mt-12 text-center">
            <Button asChild className="h-14 rounded-2xl px-10 text-lg font-black shadow-lg shadow-primary/25">
              <Link href={user ? '/dashboard' : '/signup'}>
                <CalendarCheck className="h-5 w-5" /> {user ? 'ادخل لوحة التحكم' : 'جرّب المنصة مجاناً'}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-border/60 py-8 text-center text-sm font-bold text-muted-foreground">
        {config.appName} — منصة إدارة الحضور للمعلمين
      </footer>
    </div>
  );
}
