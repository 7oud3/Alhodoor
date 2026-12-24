'use client';

import { useState, useEffect, useMemo, type CSSProperties } from 'react';
import { useUser } from '@/firebase';
import { useStudents, useAttendance, usePayments, useSchedule } from '@/hooks/use-app-data';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AppWindow,
  ArrowLeft,
  Award,
  BarChart3,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  Clock,
  Crown,
  FileText,
  GraduationCap,
  LogIn,
  ShieldCheck,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  Wallet,
} from 'lucide-react';
import { useAppConfig } from '@/hooks/use-app-config';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useRouter } from 'next/navigation';
import { addDays, format, isToday, isTomorrow } from 'date-fns';
import { ar } from 'date-fns/locale';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import BlogFeed from '@/components/features/blog/BlogFeed';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const nf = new Intl.NumberFormat('ar-EG-u-nu-latn');
const fmt = (n: number) => nf.format(n);

/* أيام الجدول مخزّنة بالإنجليزية في Firestore (ScheduleSettings) */
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type UpcomingClass = {
  key: string;
  name: string;
  grade: string;
  date: Date;
  startTime: string;
  endTime: string;
};

export default function Home() {
  const { user } = useUser();
  const { config } = useAppConfig();
  const router = useRouter();
  const { toast } = useToast();

  const { students, isLoading: studentsLoading } = useStudents();
  const { attendance, isLoading: attendanceLoading } = useAttendance();
  const { payments, isLoading: paymentsLoading } = usePayments();
  const { schedule, isLoading: scheduleLoading } = useSchedule();

  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const [range, setRange] = useState<'week' | 'month'>('week');
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstallable, setIsInstallable] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone;
    setIsStandalone(!!standalone);

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      if (!window.matchMedia('(display-mode: standalone)').matches) {
        setIsInstallable(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const isLoading = studentsLoading || attendanceLoading || paymentsLoading;

  /* نفس مصادر البيانات والحسابات الأساسية كما كانت،
     مع جمع مبالغ مدفوعات الشهر بدل عدّها فقط (amount موجود في كل سجل). */
  const stats = useMemo(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const currentMonthStr = format(new Date(), 'yyyy-MM');

    const activeStudents = students.filter((s) => !s.isArchived);
    const attendedToday = attendance.filter(
      (a) => a.date === todayStr && a.status === 'present',
    ).length;
    const absentToday = attendance.filter(
      (a) => a.date === todayStr && a.status === 'absent',
    ).length;
    const monthPayments = payments.filter((p) => p.month === currentMonthStr);
    const monthTotal = monthPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const recordedToday = attendedToday + absentToday;

    return {
      total: activeStudents.length,
      attended: attendedToday,
      absent: absentToday,
      recordedToday,
      attendanceRate: recordedToday ? Math.round((attendedToday / recordedToday) * 100) : null,
      monthTotal,
      monthCount: monthPayments.length,
    };
  }, [students, attendance, payments]);

  /* سلسلة الرسم من سجلات الحضور الفعلية: آخر 7 أيام أو آخر 30 يومًا */
  const chartData = useMemo(() => {
    const days = range === 'week' ? 7 : 30;
    const byDate = new Map<string, { present: number; absent: number }>();
    for (const record of attendance) {
      const entry = byDate.get(record.date) || { present: 0, absent: 0 };
      if (record.status === 'present') entry.present += 1;
      else if (record.status === 'absent') entry.absent += 1;
      byDate.set(record.date, entry);
    }
    return Array.from({ length: days }, (_, i) => {
      const date = addDays(new Date(), i - (days - 1));
      const key = format(date, 'yyyy-MM-dd');
      const entry = byDate.get(key) || { present: 0, absent: 0 };
      return {
        label:
          range === 'week' ? format(date, 'EEEE', { locale: ar }) : format(date, 'd/M'),
        fullLabel: format(date, 'EEEE، d MMMM', { locale: ar }),
        present: entry.present,
        absent: entry.absent,
      };
    });
  }, [attendance, range]);

  const hasChartData = chartData.some((d) => d.present > 0 || d.absent > 0);

  /* الحصص القادمة من جدول العمل (users/{uid}/config/schedule) */
  const upcoming = useMemo<UpcomingClass[]>(() => {
    if (!schedule?.isActive || !schedule.sessions?.length) return [];
    const now = new Date();
    const list: UpcomingClass[] = [];
    for (let offset = 0; offset < 8; offset += 1) {
      const date = addDays(now, offset);
      const dayName = DAY_NAMES[date.getDay()];
      for (const session of schedule.sessions) {
        if (!session.days?.includes(dayName)) continue;
        const t = (session as any).dayTimes?.[dayName] || session;
        if (offset === 0 && t.endTime && t.endTime <= format(now, 'HH:mm')) continue;
        list.push({
          key: `${session.id}-${format(date, 'yyyy-MM-dd')}`,
          name: session.name,
          grade: session.grade,
          date,
          startTime: t.startTime,
          endTime: t.endTime,
        });
      }
    }
    return list
      .sort((a, b) =>
        `${format(a.date, 'yyyy-MM-dd')}${a.startTime}`.localeCompare(
          `${format(b.date, 'yyyy-MM-dd')}${b.startTime}`,
        ),
      )
      .slice(0, 4);
  }, [schedule]);

  const handleProtectedClick = (href: string) => {
    if (!user) setShowAuthDialog(true);
    else router.push(href);
  };

  const handleInstallApp = async () => {
    if (!deferredPrompt) {
      toast({
        title: 'التثبيت متاح عبر القائمة',
        description: 'يمكنك تثبيت التطبيق من إعدادات المتصفح (Add to Home Screen).',
      });
      return;
    }
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstallable(false);
      toast({ title: 'شكراً لك!', description: 'يتم الآن إضافة الحضور إلى شاشتك الرئيسية.' });
    }
    setDeferredPrompt(null);
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'صباح الخير' : 'مساء الخير';

  const statCards = [
    {
      label: 'حضور اليوم',
      value: fmt(stats.attended),
      sub:
        stats.attendanceRate === null
          ? 'لا توجد سجلات حضور اليوم بعد'
          : `نسبة الحضور لهذا اليوم ${fmt(stats.attendanceRate)}٪`,
      icon: UserCheck,
      iconClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      href: '/attendance',
    },
    {
      label: 'إجمالي الطلاب',
      value: fmt(stats.total),
      sub: 'جميع الطلاب المسجلين',
      icon: Users,
      iconClass: 'bg-blue-600/10 text-blue-700 dark:text-sky-300',
      href: '/students',
    },
    {
      label: 'مدفوعات الشهر',
      value: `${fmt(stats.monthTotal)} ج.م`,
      sub:
        stats.monthCount === 0
          ? 'لا توجد مدفوعات مسجلة هذا الشهر'
          : `إجمالي ${fmt(stats.monthCount)} عملية هذا الشهر`,
      icon: Wallet,
      iconClass: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
      href: '/payments',
    },
    {
      label: 'غياب اليوم',
      value: fmt(stats.absent),
      sub: stats.absent === 0 ? 'لا يوجد غياب مسجل اليوم' : 'الطلاب الغائبون اليوم',
      icon: UserX,
      iconClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
      href: '/reports',
    },
  ];

  const quickLinks = [
    { name: 'تسجيل الحضور', desc: 'حضور وغياب اليوم', href: '/attendance', icon: ClipboardList },
    { name: 'الطلاب', desc: 'إضافة وإدارة الطلاب', href: '/students', icon: Users },
    { name: 'المدفوعات', desc: 'التحصيل والمتأخرات', href: '/payments', icon: Wallet },
    { name: 'الامتحانات', desc: 'تسجيل النتائج', href: '/exams', icon: FileText },
    { name: 'الجدول', desc: 'مواعيد المجموعات', href: '/schedule', icon: CalendarDays },
    { name: 'التقارير', desc: 'غياب ومتابعة أسبوعية', href: '/reports', icon: BarChart3 },
    { name: 'الباقات', desc: 'خطط المنصة والمساعد', href: '/plans', icon: Crown },
    { name: 'الفترة المحاسبية', desc: 'إغلاق ومراجعة الحسابات', href: '/accounting-period', icon: Clock },
    { name: 'شعاراتي', desc: 'إنجازاتك ونقاطك', href: '/badges', icon: Award },
  ];

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      {/* ---------- الترحيب ---------- */}
      <div className="dash-item flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
            أهلاً بك، <span className="text-gradient-brand">{user?.displayName || 'المعلم'}</span>
          </h1>
          <p className="mt-1 font-semibold text-muted-foreground">
            {greeting} — إليك نظرة سريعة على نشاطك اليوم.
          </p>
        </div>
        <span className="dash-item dash-item-pop inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-black shadow-sm" style={{ '--dash-delay': '120ms' } as CSSProperties}>
          <CalendarDays className="h-4 w-4 text-primary" />
          {format(new Date(), 'EEEE، d MMMM yyyy', { locale: ar })}
        </span>
      </div>

      {/* ---------- تثبيت التطبيق ---------- */}
      {isInstallable && !isStandalone && (
        <Card className="dash-item sidebar-navy overflow-hidden rounded-3xl border-0 text-white">
          <CardContent className="flex flex-col items-center justify-between gap-5 p-6 sm:flex-row">
            <div className="flex items-center gap-4 text-center sm:text-right">
              <span className="rounded-2xl bg-white/15 p-3 backdrop-blur">
                <AppWindow className="h-8 w-8" />
              </span>
              <span>
                <span className="block text-xl font-black">تثبيت تطبيق {config.appName}</span>
                <span className="block text-sm font-medium text-blue-100/80">
                  تجربة أسرع وإمكانية العمل بدون إنترنت على جهازك.
                </span>
              </span>
            </div>
            <Button
              onClick={handleInstallApp}
              className="h-12 shrink-0 rounded-2xl bg-white px-10 text-base font-black text-blue-900 shadow-xl hover:bg-blue-50"
            >
              تثبيت الآن
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ---------- بطاقات الإحصائيات ---------- */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card, i) =>
          isLoading ? (
            <div key={card.label} className="dash-item app-card p-6" style={{ '--dash-delay': `${i * 90}ms` } as CSSProperties}>
              <Skeleton className="h-5 w-28" />
              <Skeleton className="mt-4 h-10 w-20" />
              <Skeleton className="mt-3 h-4 w-36" />
            </div>
          ) : (
            <button
              key={card.label}
              type="button"
              onClick={() => handleProtectedClick(card.href)}
              className="dash-item dash-card app-card app-card-hover p-6 text-right"
              style={{ '--dash-delay': `${i * 90}ms` } as CSSProperties}
            >
              <span className="flex items-start justify-between gap-3">
                <span className="text-lg font-black">{card.label}</span>
                <span className={cn('dash-icon rounded-2xl p-3', card.iconClass)}>
                  <card.icon className="h-6 w-6" />
                </span>
              </span>
              <span className="mt-2 block text-4xl font-black tabular-nums tracking-tight">
                {card.value}
              </span>
              <span className="mt-2 block text-sm font-semibold text-muted-foreground">
                {card.sub}
              </span>
              {card.label === 'حضور اليوم' && stats.attendanceRate !== null && (
                <span className="mt-4 block h-2 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-gradient-to-l from-blue-600 to-sky-400 transition-all"
                    style={{ width: `${stats.attendanceRate}%` }}
                  />
                </span>
              )}
            </button>
          ),
        )}
      </div>

      {/* ---------- نظرة عامة + الحصص القادمة ---------- */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="dash-item dash-item-slide app-card xl:col-span-2" style={{ '--dash-delay': '180ms' } as CSSProperties}>
          <CardContent className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black">نظرة عامة</h2>
                <p className="mt-0.5 text-sm font-semibold text-muted-foreground">
                  متابعة الحضور والغياب خلال الفترة المحددة
                </p>
              </div>
              <div className="flex rounded-2xl bg-muted p-1" role="tablist" aria-label="فترة الرسم">
                {(
                  [
                    { key: 'week', label: 'هذا الأسبوع' },
                    { key: 'month', label: 'هذا الشهر' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={range === tab.key}
                    onClick={() => setRange(tab.key)}
                    className={cn(
                      'rounded-xl px-4 py-2 text-sm font-black transition-all',
                      range === tab.key
                        ? 'bg-blue-600 text-white shadow'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-center gap-5 text-sm font-black">
              <span className="flex items-center gap-2">
                <span className="h-1 w-6 rounded-full bg-blue-600" /> الحضور
              </span>
              <span className="flex items-center gap-2">
                <span className="h-3.5 w-3.5 rounded bg-blue-200 dark:bg-blue-500/40" /> الغياب
              </span>
            </div>

            {attendanceLoading ? (
              <Skeleton className="mt-6 h-[280px] w-full rounded-3xl" />
            ) : hasChartData ? (
              <div dir="ltr" className="mt-4 h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 10, right: 6, bottom: 0, left: -18 }}>
                    <CartesianGrid strokeDasharray="4 6" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      interval={range === 'week' ? 0 : 4}
                      tick={{ fontSize: 12, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 12, fontWeight: 700, fill: 'hsl(var(--muted-foreground))' }}
                    />
                    <Tooltip
                      cursor={{ fill: 'hsl(var(--primary) / 0.05)' }}
                      contentStyle={{
                        borderRadius: 16,
                        border: '1px solid hsl(var(--border))',
                        background: 'hsl(var(--card))',
                        color: 'hsl(var(--card-foreground))',
                        fontWeight: 700,
                        direction: 'rtl',
                        textAlign: 'right',
                      }}
                      labelFormatter={(_, payload) => payload?.[0]?.payload?.fullLabel || ''}
                      formatter={(value: any, name: any) => [fmt(Number(value) || 0), name]}
                    />
                    <Bar
                      dataKey="absent"
                      name="الغياب"
                      fill="hsl(var(--chart-2))"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={42}
                    />
                    <Line
                      type="monotone"
                      dataKey="present"
                      name="الحضور"
                      stroke="hsl(var(--chart-1))"
                      strokeWidth={3}
                      dot={{ r: 4, fill: 'hsl(var(--chart-1))', stroke: 'hsl(var(--card))', strokeWidth: 2 }}
                      activeDot={{ r: 6 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="mt-4 flex h-[280px] flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border bg-muted/40 px-6 text-center">
                <span className="rounded-2xl bg-primary/10 p-4 text-primary">
                  <CalendarCheck className="h-8 w-8" />
                </span>
                <p className="text-lg font-black">لا توجد سجلات حضور بعد</p>
                <p className="max-w-sm text-sm font-semibold text-muted-foreground">
                  بمجرد تسجيل حضور طلابك ستظهر هنا حركة الحضور والغياب يومًا بيوم.
                </p>
                <Button
                  onClick={() => handleProtectedClick('/attendance')}
                  className="mt-1 h-11 rounded-xl px-6 font-black"
                >
                  تسجيل الحضور الآن
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* الحصص القادمة */}
        <Card className="dash-item dash-item-slide app-card" style={{ '--dash-delay': '280ms' } as CSSProperties}>
          <CardContent className="flex h-full flex-col p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl font-black">الحصص القادمة</h2>
              <button
                type="button"
                onClick={() => handleProtectedClick('/schedule')}
                className="flex items-center gap-1 text-sm font-black text-primary hover:underline dark:text-sky-300"
              >
                عرض الكل <ArrowLeft className="h-4 w-4" />
              </button>
            </div>

            {scheduleLoading ? (
              <div className="mt-5 space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-[72px] w-full rounded-2xl" />
                ))}
              </div>
            ) : upcoming.length > 0 ? (
              <ul className="mt-5 flex-1 divide-y divide-border/70">
                {upcoming.map((session, i) => (
                  <li key={session.key} className="dash-row flex items-center gap-3 px-2 py-3.5 first:pt-1" style={{ '--dash-delay': `${380 + i * 90}ms` } as CSSProperties}>
                    <span className="dash-icon rounded-2xl bg-primary/10 p-3 text-primary">
                      <GraduationCap className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-black">{session.name}</span>
                      <span className="block truncate text-xs font-semibold text-muted-foreground">
                        {session.grade}
                        {' · '}
                        {isToday(session.date)
                          ? 'اليوم'
                          : isTomorrow(session.date)
                            ? 'غدًا'
                            : format(session.date, 'EEEE', { locale: ar })}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-xl bg-muted px-3 py-1.5 text-xs font-black tabular-nums" dir="ltr">
                      {session.startTime} - {session.endTime}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-5 flex flex-1 flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center">
                <span className="rounded-2xl bg-primary/10 p-4 text-primary">
                  <CalendarDays className="h-8 w-8" />
                </span>
                <p className="font-black">لا توجد حصص قادمة في جدولك</p>
                <p className="text-sm font-semibold text-muted-foreground">
                  أضف مواعيد مجموعاتك وستظهر أقرب الحصص هنا تلقائيًا.
                </p>
                <Button
                  variant="outline"
                  onClick={() => handleProtectedClick('/schedule')}
                  className="mt-1 h-11 rounded-xl px-6 font-black"
                >
                  إعداد الجدول
                </Button>
              </div>
            )}

            <Button
              variant="secondary"
              onClick={() => handleProtectedClick('/schedule')}
              className="mt-5 h-12 w-full rounded-2xl font-black"
            >
              عرض الجدول الكامل <ArrowLeft className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* ---------- روابط سريعة ---------- */}
      <section>
        <h2 className="dash-item mb-4 text-2xl font-black">روابط سريعة</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {quickLinks.map((link, i) => (
            <button
              key={link.href}
              type="button"
              onClick={() => handleProtectedClick(link.href)}
              className="dash-item dash-item-pop dash-card app-card app-card-hover group p-5 text-right"
              style={{ '--dash-delay': `${i * 70}ms` } as CSSProperties}
            >
              <span className="dash-icon inline-flex rounded-2xl bg-primary/10 p-3 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <link.icon className="h-6 w-6" />
              </span>
              <span className="mt-3 block font-black">{link.name}</span>
              <span className="mt-0.5 block text-xs font-semibold text-muted-foreground">
                {link.desc}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* المراحل الدراسية — كما كانت */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { name: 'المرحلة الابتدائية', desc: 'تأسيس المستقبل من الأول للسادس', href: '/stage/primary' },
          { name: 'المرحلة الإعدادية', desc: 'بناء الشخصية من الأول للثالث', href: '/stage/preparatory' },
          { name: 'المرحلة الثانوية', desc: 'طريق النجاح من الأول للثالث', href: '/stage/secondary' },
        ].map((stage, i) => (
          <button
            key={stage.href}
            type="button"
            onClick={() => handleProtectedClick(stage.href)}
            className="dash-item dash-item-slide dash-card app-card app-card-hover group flex items-center gap-4 p-5 text-right"
            style={{ '--dash-delay': `${i * 110}ms` } as CSSProperties}
          >
            <span className="dash-icon rounded-2xl bg-primary/10 p-3.5 text-primary">
              <GraduationCap className="h-7 w-7" />
            </span>
            <span className="flex-1">
              <span className="block text-lg font-black">{stage.name}</span>
              <span className="block text-xs font-semibold text-muted-foreground">{stage.desc}</span>
            </span>
            <ArrowLeft className="h-5 w-5 text-muted-foreground transition-transform group-hover:-translate-x-1" />
          </button>
        ))}
      </section>

      <div className="dash-item" style={{ '--dash-delay': '200ms' } as CSSProperties}>
        <BlogFeed />
      </div>

      {/* ---------- تنبيه تسجيل الدخول ---------- */}
      <Dialog open={showAuthDialog} onOpenChange={setShowAuthDialog}>
        <DialogContent className="max-w-md overflow-hidden rounded-[2rem] border-0 p-0 shadow-2xl">
          <div className="h-2 w-full bg-gradient-to-l from-blue-700 to-sky-400" />
          <div className="space-y-7 p-8 text-right">
            <DialogHeader className="text-center">
              <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-[1.75rem] bg-primary/10">
                <ShieldCheck className="h-10 w-10 text-primary" />
              </div>
              <DialogTitle className="text-3xl font-black">هوية المعلم</DialogTitle>
              <DialogDescription className="pt-2 font-bold leading-relaxed text-muted-foreground">
                هذا النطاق مخصص للمعلمين المسجلين فقط. يرجى إثبات هويتك للمتابعة.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3">
              <Button
                onClick={() => router.push('/login')}
                className="h-14 gap-3 rounded-2xl text-lg font-black shadow-lg shadow-primary/25"
              >
                <LogIn className="h-5 w-5" /> تسجيل الدخول
              </Button>
              <Button
                onClick={() => router.push('/signup')}
                variant="outline"
                className="h-14 gap-3 rounded-2xl text-lg font-black"
              >
                <UserPlus className="h-5 w-5" /> إنشاء حساب جديد
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
