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
import { fetchBlogPosts, type BlogEntry } from '@/lib/blog';
import SiteFooter from '@/components/layout/SiteFooter';
import InstallAppButton from '@/components/layout/InstallAppButton';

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
  const { user, isUserLoading } = useUser();
  const { config } = useAppConfig();
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [posts, setPosts] = useState<BlogEntry[]>([]);

  useEffect(() => {
    let alive = true;
    // الزيارة بتتسجل من VisitTracker في التخطيط العام (أي صفحة دخول)،
    // وهنا بنجيب الإحصائيات من غير كاش ونحدّثها فور ما الزيارة تتعدّ
    // وكل دقيقة، عشان الزوار والمستخدمين يزيدوا قدام العين من غير ريفريش.
    const loadStats = () => {
      fetch(`${WORKER_BASE_URL}/public-stats?t=${Date.now()}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          if (alive && d?.ok) setStats(d);
        })
        .catch(() => {});
    };
    loadStats();
    const onCounted = (e: Event) => {
      const visitors = (e as CustomEvent).detail?.visitors;
      if (typeof visitors === 'number') {
        setStats((s) => (s ? { ...s, visitors: Math.max(s.visitors, visitors) } : s));
      }
      loadStats();
    };
    window.addEventListener('alhodoor:visit-counted', onCounted);
    // إعادة جلب بعد ثواني عشان لو الزيارة اتعدّت بعد أول جلب للإحصائيات
    const retry = setTimeout(loadStats, 3000);
    const timer = setInterval(loadStats, 60000);
    fetchBlogPosts(3).then((p) => alive && setPosts(p)).catch(() => {});
    return () => {
      alive = false;
      window.removeEventListener('alhodoor:visit-counted', onCounted);
      clearTimeout(retry);
      clearInterval(timer);
    };
  }, []);

  const statCards = [
    { icon: Users, label: 'مستخدمو المنصة', value: stats ? fmt(stats.users) : '—' },
    { icon: Eye, label: 'زيارات المنصة', value: stats ? fmt(stats.visitors) : '—' },
    {
      icon: Star,
      label: 'متوسط التقييم',
      value: stats?.ratingAvg ? `${stats.ratingAvg.toFixed(1)} / 5` : 'لا تقييمات بعد',
    },
    { icon: MessageSquareText, label: 'عدد التقييمات', value: stats ? fmt(stats.reviewsCount) : '—' },
  ];

  return (
    <div className="min-h-screen bg-background font-body text-foreground" dir="rtl">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] w-full max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/favicon.svg" alt={config.appName} className="h-11 w-11 rounded-2xl shadow-lg" />
            <span className="text-2xl font-black tracking-tight">{config.appName}</span>
          </Link>
          <div className="mr-auto flex items-center gap-2">
            {isUserLoading ? (
              <div aria-hidden="true" className="h-11 w-36 animate-pulse rounded-xl bg-muted" />
            ) : user ? (
              <Button asChild className="h-11 rounded-xl px-5 font-black shadow-lg shadow-primary/25">
                <Link href="/dashboard">
                  لوحة التحكم <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" className="h-11 rounded-xl px-2.5 font-black sm:px-4">
                  <Link href="/login">
                    <LogIn className="h-4 w-4" /> <span className="hidden xs:inline sm:inline">تسجيل الدخول</span><span className="sm:hidden">دخول</span>
                  </Link>
                </Button>
                <Button asChild className="h-11 rounded-xl px-3 font-black shadow-lg shadow-primary/25 sm:px-5">
                  <Link href="/signup">
                    <UserPlus className="h-4 w-4" /> <span className="hidden sm:inline">حساب جديد مجاناً</span><span className="sm:hidden">حساب جديد</span>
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
            <Sparkles className="h-4 w-4" /> منصة المعلم المتكاملة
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
              <Link href={isUserLoading ? '#' : user ? '/dashboard' : '/signup'} aria-disabled={isUserLoading}>
                {isUserLoading ? 'جاري التحميل…' : user ? 'ادخل لوحة التحكم' : 'ابدأ مجاناً الآن'} <ArrowLeft className="h-5 w-5" />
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
          <p className="mx-auto mt-3 max-w-2xl text-center font-semibold text-muted-foreground">
            تقييمات حقيقية من معلمين بيستخدموا المنصة، من غير أي تقييمات وهمية.
          </p>

          {stats && stats.reviewsCount > 0 ? (
            <>
              <div className="app-card mx-auto mt-10 grid max-w-3xl items-center gap-8 p-7 sm:grid-cols-[auto_1fr] sm:p-9">
                <div className="text-center">
                  <p className="text-6xl font-black tabular-nums">{stats.ratingAvg?.toFixed(1) ?? '—'}</p>
                  <div className="mt-2 flex items-center justify-center gap-1" aria-label="متوسط التقييم">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={i < Math.round(stats.ratingAvg ?? 0) ? 'h-6 w-6 fill-amber-400 text-amber-400' : 'h-6 w-6 text-muted-foreground/40'} />
                    ))}
                  </div>
                  <p className="mt-2 font-bold text-muted-foreground">من {fmt(stats.reviewsCount)} تقييم حقيقي</p>
                </div>
                <div className="space-y-2.5">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = stats.reviews.filter((r) => r.rating === star).length;
                    const pct = stats.reviews.length ? Math.round((count / stats.reviews.length) * 100) : 0;
                    return (
                      <div key={star} className="flex items-center gap-3 font-black">
                        <span className="flex w-10 items-center gap-1 tabular-nums">{star} <Star className="h-4 w-4 fill-amber-400 text-amber-400" /></span>
                        <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`نسبة تقييمات ${star} نجوم`}>
                          <div className="h-full rounded-full bg-gradient-to-l from-amber-400 to-amber-500 transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="w-12 text-left tabular-nums text-muted-foreground">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {stats.reviews.map((review, i) => (
                  <figure key={i} className="app-card app-card-hover flex flex-col p-6">
                    <div className="flex items-center gap-1" aria-label={`تقييم ${review.rating} من 5`}>
                      {Array.from({ length: 5 }).map((_, s2) => (
                        <Star key={s2} className={s2 < review.rating ? 'h-5 w-5 fill-amber-400 text-amber-400' : 'h-5 w-5 text-muted-foreground/40'} />
                      ))}
                      <span className="mr-auto rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-black text-emerald-700 dark:text-emerald-300">مستخدم موثّق</span>
                    </div>
                    <blockquote className="mt-3 flex-1 font-semibold leading-relaxed">{review.comment}</blockquote>
                    <figcaption className="mt-5 flex items-center gap-3 border-t border-border/60 pt-4">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-600/10 text-lg font-black text-blue-700 dark:text-sky-300">
                        {review.name.trim().charAt(0) || 'م'}
                      </span>
                      <span className="font-black">{review.name.trim() || 'مستخدم الحضور'}</span>
                      <UserCheck className="mr-auto h-5 w-5 text-primary" />
                    </figcaption>
                  </figure>
                ))}
              </div>
            </>
          ) : (
            <p className="mx-auto mt-8 max-w-xl text-center font-semibold text-muted-foreground">
              لسه مفيش تقييمات منشورة. أول تقييمات حقيقية من المستخدمين هتظهر هنا.
            </p>
          )}
          <div className="mt-12 text-center">
            <Button asChild className="h-14 rounded-2xl px-10 text-lg font-black shadow-lg shadow-primary/25">
              <Link href={isUserLoading ? '#' : user ? '/dashboard' : '/signup'} aria-disabled={isUserLoading}>
                <CalendarCheck className="h-5 w-5" /> {isUserLoading ? 'جاري التحميل…' : user ? 'ادخل لوحة التحكم' : 'جرّب المنصة مجاناً'}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {posts.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-black sm:text-4xl">من مدونة الحضور</h2>
              <p className="mt-2 font-semibold text-muted-foreground">شروحات ومقالات تساعدك تدير فصولك بذكاء.</p>
            </div>
            <Button asChild variant="outline" className="h-12 rounded-xl px-6 font-black">
              <Link href="/blog">كل المقالات <ArrowLeft className="h-4 w-4" /></Link>
            </Button>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            {posts.map((post) => (
              <Link key={post.id} href={`/blog/${post.slug}`} className="app-card app-card-hover flex flex-col overflow-hidden">
                {post.thumbnail && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.thumbnail} alt={post.title} className="aspect-[16/10] w-full cursor-zoom-in object-cover object-center transition duration-300 hover:scale-[1.03]" loading="lazy" />
                )}
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-lg font-black leading-snug">{post.title}</h3>
                  <p className="mt-2 line-clamp-3 flex-1 font-semibold leading-relaxed text-muted-foreground">{post.summary}…</p>
                  <p className="mt-4 inline-flex items-center gap-1 font-black text-primary">
                    اقرأ المقال <ArrowLeft className="h-4 w-4" />
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="border-t border-border/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center px-4 py-16 text-center sm:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/api/icon/192" alt="تطبيق الحضور" className="h-24 w-24 rounded-[1.75rem] shadow-2xl" />
          <h2 className="mt-6 text-3xl font-black sm:text-4xl">حمّل تطبيق الحضور على جهازك</h2>
          <p className="mx-auto mt-3 max-w-2xl font-semibold leading-relaxed text-muted-foreground">
            وصول أسرع من الشاشة الرئيسية، شغل أوفلاين، وإشعارات فورية على جهازك حتى والتطبيق مقفول.
            لو كنسلت إشعار التثبيت المنبثق، الزر ده موجود هنا دايماً.
          </p>
          <div className="mt-8">
            <InstallAppButton />
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
