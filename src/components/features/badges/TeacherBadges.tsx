'use client';

import { useMemo, useState } from 'react';
import {
  Award, BadgeCheck, BarChart3, CalendarDays, CheckCircle2, Coins, Crown,
  FileText, Flame, Gem, GraduationCap, LayoutGrid, Link2, Lock, Medal,
  ShieldCheck, Sparkles, Sprout, Star, Target, Trophy, UserCheck, Users, Wallet,
} from 'lucide-react';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useAttendance, useExams, usePayments, useSchedule, useStudents } from '@/hooks/use-app-data';
import { buildBadges, badgeSummary, type TeacherBadge } from '@/lib/badges';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const ICONS: Record<string, any> = {
  sprout: Sprout, users: Users, graduation: GraduationCap, star: Star,
  layout: LayoutGrid, calendar: CalendarDays, check: CheckCircle2,
  shield: ShieldCheck, trophy: Trophy, target: Target, wallet: Wallet,
  coins: Coins, file: FileText, chart: BarChart3, medal: Medal,
  user: UserCheck, badge: BadgeCheck, crown: Crown, link: Link2,
  flame: Flame, gem: Gem,
};
// ألوان الشعارات مكتوبة هنا عشان Tailwind يولّدها (تعريفاتها في lib/badges.ts)
// from-emerald-500 to-teal-400 from-blue-600 to-sky-400 from-indigo-600 to-violet-400
// from-amber-500 to-yellow-300 from-cyan-600 to-sky-400 from-violet-600 to-fuchsia-400
// from-emerald-600 to-lime-400 from-blue-700 to-cyan-400 from-amber-600 to-orange-400
// from-rose-500 to-orange-400 from-teal-600 to-emerald-400 from-yellow-500 to-amber-400
// from-sky-600 to-blue-400 from-purple-600 to-indigo-400 from-fuchsia-600 to-pink-400
// from-slate-600 to-slate-400 from-sky-500 to-cyan-300 from-blue-600 to-violet-400
// from-orange-600 to-red-400 from-cyan-500 to-blue-500
const nf = new Intl.NumberFormat('ar-EG-u-nu-latn');
const fmt = (n: number) => nf.format(n);

export function useTeacherBadges() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { students, isLoading: a } = useStudents();
  const { attendance, isLoading: b } = useAttendance();
  const { payments, isLoading: c } = usePayments();
  const { exams, isLoading: d } = useExams();
  const { schedule, isLoading: e } = useSchedule();
  const profileRef = useMemoFirebase(() => (user && firestore ? doc(firestore, 'users', user.uid) : null), [user, firestore]);
  const { data: profile, isLoading: f } = useDoc<any>(profileRef);

  const badges = useMemo(() => {
    const present = attendance.filter((x: any) => x.status === 'present').length;
    const validExams = exams.filter((x: any) => Number(x.totalScore) > 0);
    const examAverage = validExams.length
      ? Math.round(validExams.reduce((s: number, x: any) => s + (Number(x.score) / Number(x.totalScore)) * 100, 0) / validExams.length)
      : 0;
    const created = user?.metadata?.creationTime ? new Date(user.metadata.creationTime).getTime() : Date.now();
    return buildBadges({
      students: students.filter((s: any) => !s.isArchived).length,
      groups: schedule?.sessions?.length || 0,
      present,
      attendanceTotal: attendance.length,
      attendanceRate: attendance.length ? Math.round((present / attendance.length) * 100) : 0,
      payments: payments.length,
      exams: exams.length,
      examAverage,
      accountDays: Math.max(0, Math.floor((Date.now() - created) / 86400000)),
      profileComplete: Boolean((profile?.displayName || user?.displayName) && (profile?.photoURL || user?.photoURL) && profile?.phone),
      verified: Boolean(profile?.isVerified),
      assistantPackage: Boolean(profile?.hasAssistantPackage),
      shortLinks: Boolean(profile?.shortLinksPlan || profile?.shortLinksStatus === 'active'),
    });
  }, [students, attendance, payments, exams, schedule, profile, user]);

  return { badges, summary: badgeSummary(badges), isLoading: a || b || c || d || e || f };
}

function BadgeMedal({ badge, size = 'md' }: { badge: TeacherBadge; size?: 'md'|'lg' }) {
  const Icon = ICONS[badge.icon] || Award;
  return (
    <span className={cn('relative flex shrink-0 items-center justify-center rounded-full text-white shadow-lg ring-4 ring-white/70 dark:ring-white/10',
      size === 'lg' ? 'h-28 w-28' : 'h-20 w-20',
      badge.earned ? `bg-gradient-to-br ${badge.gradient}` : 'bg-gradient-to-br from-slate-300 to-slate-400 grayscale dark:from-slate-700 dark:to-slate-600')}>
      <span className="absolute inset-1.5 rounded-full border-2 border-dashed border-white/50" />
      <Icon className={size === 'lg' ? 'h-12 w-12' : 'h-9 w-9'} />
      {!badge.earned && <span className="absolute -bottom-1 -left-1 rounded-full bg-slate-700 p-1.5 text-white shadow"><Lock className="h-3.5 w-3.5" /></span>}
    </span>
  );
}

export default function TeacherBadges() {
  const { badges, summary, isLoading } = useTeacherBadges();
  const [filter, setFilter] = useState<'all'|'earned'|'locked'>('all');
  const [selected, setSelected] = useState<TeacherBadge | null>(null);
  const shown = badges.filter(b => filter === 'all' || (filter === 'earned' ? b.earned : !b.earned));
  const nextBadge = badges.filter(b => !b.earned).sort((x, y) => y.progress - x.progress)[0];

  if (isLoading) return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0,1,2,3].map(i => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>;

  return (
    <div className="space-y-6">
      <section className="sidebar-navy overflow-hidden rounded-[2rem] p-6 text-white shadow-xl sm:p-8">
        <div className="flex flex-wrap items-center gap-6">
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-yellow-300 text-amber-900 shadow-2xl ring-8 ring-white/10">
            <Trophy className="h-11 w-11" />
          </span>
          <div className="min-w-56 flex-1">
            <p className="flex items-center gap-2 text-sm font-black text-sky-200"><Sparkles className="h-4 w-4" /> مستوى المعلم</p>
            <h2 className="mt-1 text-3xl font-black sm:text-4xl">{summary.level.name}</h2>
            <p className="mt-1 font-semibold text-blue-100/80">جمعت {fmt(summary.earnedCount)} من {fmt(summary.total)} شعاراً</p>
            <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-gradient-to-l from-amber-300 to-yellow-400 transition-all" style={{ width: `${Math.round((summary.earnedCount / summary.total) * 100)}%` }} />
            </div>
            {summary.next && <p className="mt-2 text-xs font-bold text-blue-100/70">باقي {fmt(summary.next.min - summary.points)} نقطة لمستوى «{summary.next.name}»</p>}
          </div>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-3xl bg-white/10 px-6 py-4 backdrop-blur"><p className="text-3xl font-black tabular-nums">{fmt(summary.points)}</p><p className="text-xs font-bold text-blue-100/75">نقطة إنجاز</p></div>
            <div className="rounded-3xl bg-white/10 px-6 py-4 backdrop-blur"><p className="text-3xl font-black tabular-nums">{fmt(summary.earnedCount)}</p><p className="text-xs font-bold text-blue-100/75">شعار مكتسب</p></div>
          </div>
        </div>
        {nextBadge && (
          <button type="button" onClick={() => setSelected(nextBadge)} className="mt-6 flex w-full flex-wrap items-center gap-3 rounded-3xl bg-white/10 p-4 text-right backdrop-blur transition hover:bg-white/15">
            <Award className="h-6 w-6 text-amber-300" />
            <span className="flex-1"><span className="block font-black">الشعار الأقرب إليك: {nextBadge.name}</span><span className="text-xs font-semibold text-blue-100/75">{nextBadge.requirement} — أنجزت {fmt(nextBadge.progress)}٪</span></span>
            <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-black text-amber-950">+{fmt(nextBadge.points)} نقطة</span>
          </button>
        )}
      </section>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="تصفية الشعارات">
        {([['all','كل الشعارات'],['earned','المكتسبة'],['locked','القادمة']] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={filter === key} onClick={() => setFilter(key)}
            className={cn('h-11 rounded-2xl px-5 font-black transition', filter === key ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/25' : 'border border-border bg-card hover:bg-muted')}>
            {label}
          </button>
        ))}
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {shown.map(badge => (
          <button key={badge.id} type="button" onClick={() => setSelected(badge)}
            className={cn('app-card app-card-hover group p-6 text-center', !badge.earned && 'opacity-90')}>
            <span className="flex justify-center"><BadgeMedal badge={badge} /></span>
            <span className="mt-4 block text-xs font-black text-primary dark:text-sky-300">{badge.category}</span>
            <span className="mt-1 block text-xl font-black">{badge.name}</span>
            <span className="mx-auto mt-2 block min-h-10 max-w-xs text-sm font-semibold leading-relaxed text-muted-foreground">{badge.description}</span>
            <span className="mt-4 block h-2.5 overflow-hidden rounded-full bg-muted">
              <span className={cn('block h-full rounded-full bg-gradient-to-l transition-all', badge.earned ? badge.gradient : 'from-blue-600 to-sky-400')} style={{ width: `${badge.progress}%` }} />
            </span>
            <span className="mt-2 flex items-center justify-between text-xs font-black">
              <span className={badge.earned ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}>{badge.earned ? 'تم الحصول عليه' : `${fmt(badge.current)} / ${fmt(badge.target)}`}</span>
              <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-amber-700 dark:text-amber-300">+{fmt(badge.points)} نقطة</span>
            </span>
          </button>
        ))}
      </section>

      <Dialog open={Boolean(selected)} onOpenChange={open => !open && setSelected(null)}>
        <DialogContent className="max-w-md rounded-[2rem] p-0 overflow-hidden">
          {selected && (
            <div className="p-8 text-center">
              <div className="flex justify-center"><BadgeMedal badge={selected} size="lg" /></div>
              <DialogHeader className="mt-5 text-center">
                <p className="text-xs font-black text-primary">{selected.category} · +{fmt(selected.points)} نقطة</p>
                <DialogTitle className="text-3xl font-black">{selected.name}</DialogTitle>
                <DialogDescription className="pt-1 font-semibold leading-relaxed">{selected.description}</DialogDescription>
              </DialogHeader>
              <div className="mt-6 space-y-3 rounded-3xl bg-muted/60 p-5 text-right text-sm font-bold">
                <p className="flex justify-between gap-3"><span className="text-muted-foreground">شرط الحصول</span><span>{selected.requirement}</span></p>
                <p className="flex justify-between gap-3"><span className="text-muted-foreground">تقدمك</span><span className="tabular-nums">{fmt(selected.current)} / {fmt(selected.target)} ({fmt(selected.progress)}٪)</span></p>
                <p className="flex justify-between gap-3"><span className="text-muted-foreground">الحالة</span><span className={selected.earned ? 'text-emerald-600' : ''}>{selected.earned ? 'مكتسب' : `باقي ${fmt(selected.remaining)}`}</span></p>
              </div>
              <div className="mt-4 h-3 overflow-hidden rounded-full bg-muted">
                <div className={cn('h-full rounded-full bg-gradient-to-l', selected.gradient)} style={{ width: `${selected.progress}%` }} />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
