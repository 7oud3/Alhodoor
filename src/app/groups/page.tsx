'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import {
  ArrowLeft,
  CalendarCheck,
  CalendarDays,
  Clock,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Wallet,
} from 'lucide-react';

import { useAttendance, usePayments, useSchedule, useStudents } from '@/hooks/use-app-data';
import { PageHeader, PageHeaderTitle, PageHeaderDescription } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const DAYS = [
  { value: 'Saturday', label: 'السبت' },
  { value: 'Sunday', label: 'الأحد' },
  { value: 'Monday', label: 'الاثنين' },
  { value: 'Tuesday', label: 'الثلاثاء' },
  { value: 'Wednesday', label: 'الأربعاء' },
  { value: 'Thursday', label: 'الخميس' },
  { value: 'Friday', label: 'الجمعة' },
];
const dayLabel = (value: string) => DAYS.find((d) => d.value === value)?.label || value;

interface GroupSession {
  id: string;
  name: string;
  grade: string;
  days: string[];
  startTime: string;
  endTime: string;
  dayTimes?: Record<string, { startTime: string; endTime: string }>;
  feeCollectionDay?: number;
  monthlyFee?: number;
}

const emptyForm: Omit<GroupSession, 'id'> = {
  name: '',
  grade: '',
  days: [],
  startTime: '16:00',
  endTime: '18:00',
  dayTimes: {},
  feeCollectionDay: 1,
  monthlyFee: 0,
};

export default function GroupsPage() {
  const { schedule, updateSchedule } = useSchedule();
  const { students, updateStudent } = useStudents();
  const { attendance } = useAttendance();
  const { payments } = usePayments();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<GroupSession | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [assignGroup, setAssignGroup] = useState<GroupSession | null>(null);

  const groups: GroupSession[] = useMemo(
    () => (schedule?.sessions || []) as GroupSession[],
    [schedule],
  );
  const activeStudents = useMemo(() => students.filter((s: any) => !s.isArchived), [students]);
  const today = format(new Date(), 'yyyy-MM-dd');
  const todayAttendance = useMemo(
    () => attendance.filter((a: any) => a.date === today),
    [attendance, today],
  );

  const statsOf = (group: GroupSession) => {
    const members = activeStudents.filter((s: any) => s.groupId === group.id);
    const ids = new Set(members.map((s: any) => s.id));
    const present = todayAttendance.filter(
      (a: any) => ids.has(a.studentId) && a.status === 'present',
    ).length;
    const absent = todayAttendance.filter(
      (a: any) => ids.has(a.studentId) && a.status === 'absent',
    ).length;
    const month = format(new Date(), 'yyyy-MM');
    const paidIds = new Set((payments || []).filter((p: any) => p.month === month).map((p: any) => p.studentId));
    const unpaid = members.filter((m: any) => !paidIds.has(m.id)).length;
    return { members, present, absent, unpaid };
  };

  const saveGroups = (next: GroupSession[]) => {
    updateSchedule({ isActive: true, sessions: next } as any);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (group: GroupSession) => {
    setEditing(group);
    setForm({ name: group.name, grade: group.grade, days: group.days || [], startTime: group.startTime, endTime: group.endTime, dayTimes: Object.fromEntries((group.days||[]).map(d=>[d, group.dayTimes?.[d] || {startTime: group.startTime, endTime: group.endTime}])), feeCollectionDay: group.feeCollectionDay || 1, monthlyFee: group.monthlyFee || 0 });
    setDialogOpen(true);
  };

  const submit = () => {
    if (!form.name.trim() || form.days.length === 0) {
      toast({ variant: 'destructive', title: 'اكتب اسم المجموعة واختار أيامها' });
      return;
    }
    const firstDay = DAYS.map(d=>d.value).find(d=>form.days.includes(d)) || form.days[0];
    const normalized = { ...form, dayTimes: Object.fromEntries(form.days.map(d=>[d, form.dayTimes?.[d] || {startTime: form.startTime, endTime: form.endTime}])), startTime: form.dayTimes?.[firstDay]?.startTime || form.startTime, endTime: form.dayTimes?.[firstDay]?.endTime || form.endTime };
    if (editing) {
      saveGroups(groups.map((g) => (g.id === editing.id ? { ...g, ...normalized } : g)));
      toast({ title: 'تم تعديل المجموعة' });
    } else {
      saveGroups([...groups, { id: `group-${Date.now()}`, ...normalized }]);
      toast({ title: 'تم إنشاء المجموعة', description: 'ضيف طلابها من زر إضافة طلاب.' });
    }
    setDialogOpen(false);
  };

  const remove = (group: GroupSession) => {
    saveGroups(groups.filter((g) => g.id !== group.id));
    toast({ title: 'تم حذف المجموعة', description: 'طلابها لسه موجودين، بس من غير مجموعة.' });
  };

  const toggleDay = (day: string) =>
    setForm((f) => ({
      ...f,
      days: f.days.includes(day) ? f.days.filter((d) => d !== day) : [...f.days, day],
      dayTimes: f.days.includes(day) ? f.dayTimes : { ...(f.dayTimes || {}), [day]: f.dayTimes?.[day] || { startTime: f.startTime, endTime: f.endTime } },
    }));
  const setDayTime = (day: string, key: 'startTime' | 'endTime', value: string) =>
    setForm((f) => ({ ...f, dayTimes: { ...(f.dayTimes || {}), [day]: { startTime: f.dayTimes?.[day]?.startTime || f.startTime, endTime: f.dayTimes?.[day]?.endTime || f.endTime, [key]: value } } }));

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader className="border-0 pb-0">
          <PageHeaderTitle className="text-3xl font-black">المجموعات</PageHeaderTitle>
          <PageHeaderDescription>
            كل مجموعة بمواعيدها وطلابها وحضورها لوحدها — مناسب للي بيشتغل بمجموعات.
          </PageHeaderDescription>
        </PageHeader>
        <div className="flex gap-2">
          <Button onClick={openCreate} className="h-12 rounded-xl px-6 font-black shadow-lg shadow-primary/25">
            <Plus className="h-5 w-5" /> مجموعة جديدة
          </Button>
          <Button asChild variant="outline" className="h-12 rounded-xl px-5 font-bold">
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4" /> رجوع
            </Link>
          </Button>
        </div>
      </div>

      {groups.length === 0 ? (
        <Card className="rounded-[2rem] border-dashed shadow-none">
          <CardContent className="flex flex-col items-center gap-4 p-12 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
              <Users className="h-8 w-8" />
            </span>
            <div>
              <p className="text-xl font-black">لسه مفيش مجموعات</p>
              <p className="mt-1 font-semibold text-muted-foreground">
                اعمل أول مجموعة بمواعيدها، وضيف طلابها، وسجل حضور كل مجموعة لوحدها.
              </p>
            </div>
            <Button onClick={openCreate} className="h-12 rounded-xl px-8 font-black">
              <Plus className="h-5 w-5" /> إنشاء مجموعة
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {groups.map((group) => {
            const { members, present, absent, unpaid } = statsOf(group);
            return (
              <Card key={group.id} className="app-card overflow-hidden">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-xl font-black">{group.name}</CardTitle>
                      <p className="mt-1 font-bold text-muted-foreground">{group.grade || 'بدون صف محدد'}</p>
                    </div>
                    <Badge className="rounded-lg bg-primary/10 font-black text-primary hover:bg-primary/10">
                      {members.length} طالب
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    {DAYS.filter(d=>(group.days||[]).includes(d.value)).map((day) => {
                      const t = group.dayTimes?.[day.value] || { startTime: group.startTime, endTime: group.endTime };
                      return (
                        <div key={day.value} className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2 font-black">
                          <span>{day.label}</span>
                          <span className="flex items-center gap-1.5 text-sm text-muted-foreground"><Clock className="h-4 w-4 text-primary" /><span dir="ltr">{t.startTime} – {t.endTime}</span></span>
                        </div>
                      );
                    })}
                  </div>
                  {(() => {
                    const day = group.feeCollectionDay || 1;
                    const now = new Date();
                    const due = now.getDate() >= day && unpaid > 0;
                    const soon = !due && day - now.getDate() <= 3 && day >= now.getDate();
                    return (
                      <div className={cn('flex items-center justify-between rounded-2xl p-3 font-black', due ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : soon ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' : 'bg-primary/10 text-primary')}>
                        <span className="flex items-center gap-2 text-sm"><Wallet className="h-4 w-4" /> تحصيل الرسوم: يوم {day} من كل شهر{group.monthlyFee ? ` — ${group.monthlyFee} ج.م للطالب` : ''}</span>
                        <span className="text-xs">{unpaid > 0 ? `${unpaid} لم يسدد هذا الشهر` : 'الكل سدد هذا الشهر'}</span>
                      </div>
                    );
                  })()}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-emerald-500/10 p-3 text-center">
                      <p className="flex items-center justify-center gap-1 text-2xl font-black text-emerald-600 dark:text-emerald-400">
                        <UserCheck className="h-5 w-5" /> {present}
                      </p>
                      <p className="text-xs font-black text-muted-foreground">حاضر اليوم</p>
                    </div>
                    <div className="rounded-2xl bg-rose-500/10 p-3 text-center">
                      <p className="flex items-center justify-center gap-1 text-2xl font-black text-rose-600 dark:text-rose-400">
                        <UserX className="h-5 w-5" /> {absent}
                      </p>
                      <p className="text-xs font-black text-muted-foreground">غائب اليوم</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button asChild className="h-11 rounded-xl font-black">
                      <Link href="/attendance">
                        <CalendarCheck className="h-4 w-4" /> حضور المجموعة
                      </Link>
                    </Button>
                    <Button variant="outline" onClick={() => setAssignGroup(group)} className="h-11 rounded-xl font-black">
                      <UserPlus className="h-4 w-4" /> طلاب المجموعة
                    </Button>
                    <Button variant="ghost" onClick={() => openEdit(group)} className="h-10 rounded-xl font-bold">
                      <Pencil className="h-4 w-4" /> تعديل
                    </Button>
                    <Button variant="ghost" onClick={() => remove(group)} className="h-10 rounded-xl font-bold text-rose-600 hover:text-rose-700">
                      <Trash2 className="h-4 w-4" /> حذف
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* إنشاء/تعديل مجموعة */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md rounded-[2rem]" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black">{editing ? 'تعديل المجموعة' : 'مجموعة جديدة'}</DialogTitle>
            <DialogDescription className="font-bold">اسم المجموعة وصفها ومواعيدها الأسبوعية.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="font-black">اسم المجموعة</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="مثال: مجموعة السبت صباحاً" className="h-12 rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label className="font-black">الصف / المستوى</Label>
              <Input value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} placeholder="مثال: الصف الأول الثانوي" className="h-12 rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-2 font-black">
                <CalendarDays className="h-4 w-4 text-primary" /> أيام المجموعة
              </Label>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((day) => (
                  <button
                    key={day.value}
                    type="button"
                    onClick={() => toggleDay(day.value)}
                    className={cn(
                      'rounded-xl border px-3.5 py-2 text-sm font-black transition-colors',
                      form.days.includes(day.value)
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-muted/50 hover:bg-muted',
                    )}
                  >
                    {day.label}
                  </button>
                ))}
              </div>
            </div>
            {form.days.length > 0 && (
              <div className="space-y-2">
                <Label className="flex items-center gap-2 font-black"><Clock className="h-4 w-4 text-primary" /> موعد كل يوم</Label>
                {DAYS.filter(d=>form.days.includes(d.value)).map((day) => (
                  <div key={day.value} className="grid grid-cols-[72px_1fr_1fr] items-center gap-2 rounded-2xl bg-muted/50 p-2.5">
                    <span className="font-black">{day.label}</span>
                    <Input type="time" aria-label={`بداية ${day.label}`} value={form.dayTimes?.[day.value]?.startTime || form.startTime} onChange={(e) => setDayTime(day.value, 'startTime', e.target.value)} className="h-11 rounded-xl" />
                    <Input type="time" aria-label={`نهاية ${day.label}`} value={form.dayTimes?.[day.value]?.endTime || form.endTime} onChange={(e) => setDayTime(day.value, 'endTime', e.target.value)} className="h-11 rounded-xl" />
                  </div>
                ))}
                <p className="text-xs font-semibold text-muted-foreground">كل يوم تختاره يظهر له موعده لوحده، وتقدر تعمل مجموعات كتير بمواعيد مختلفة.</p>
              </div>
            )}
            <div className="space-y-2">
              <Label className="flex items-center gap-2 font-black"><Wallet className="h-4 w-4 text-primary" /> موعد تحصيل رسوم المجموعة</Label>
              <div className="flex items-center gap-2">
                <span className="font-bold text-muted-foreground">يوم</span>
                <Input type="number" min={1} max={28} value={form.feeCollectionDay || 1}
                  onChange={(e) => setForm({ ...form, feeCollectionDay: Math.min(28, Math.max(1, Number(e.target.value) || 1)) })}
                  className="h-12 w-24 rounded-xl text-center font-black" />
                <span className="font-bold text-muted-foreground">من كل شهر</span>
              </div>
              <p className="text-xs font-semibold text-muted-foreground">المعلم يحدد الموعد لكل مجموعة لوحدها، وهيظهر تنبيه على بطاقة المجموعة قرب الموعد ومع عدد اللي لسه مسددوش.</p>
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-2 font-black"><Wallet className="h-4 w-4 text-primary" /> سعر المجموعة الشهري للطالب (ج.م)</Label>
              <Input type="number" min={0} value={form.monthlyFee || ''} placeholder="مثال: 150"
                onChange={(e) => setForm({ ...form, monthlyFee: Math.max(0, Number(e.target.value) || 0) })}
                className="h-12 rounded-xl font-black" />
              <p className="text-xs font-semibold text-muted-foreground">ده المبلغ اللي ولي الأمر هيدفعه عن الطالب في المجموعة دي كل شهر.</p>
            </div>
            <Button onClick={submit} className="h-13 w-full rounded-xl py-3.5 text-base font-black">
              {editing ? 'حفظ التعديل' : 'إنشاء المجموعة'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* طلاب المجموعة */}
      <Dialog open={!!assignGroup} onOpenChange={(open) => !open && setAssignGroup(null)}>
        <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto rounded-[2rem]" dir="rtl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black">طلاب {assignGroup?.name}</DialogTitle>
            <DialogDescription className="font-bold">علّم على الطالب عشان يدخل المجموعة، وشيل العلامة عشان يخرج.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {activeStudents.length === 0 && (
              <p className="py-6 text-center font-bold text-muted-foreground">لسه مفيش طلاب مسجلين.</p>
            )}
            {activeStudents.map((student: any) => {
              const inGroup = student.groupId === assignGroup?.id;
              return (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => updateStudent(student.id, { groupId: inGroup ? '' : assignGroup!.id } as any)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-2xl border p-3.5 text-right font-bold transition-colors',
                    inGroup ? 'border-primary bg-primary/10' : 'border-border bg-muted/40 hover:bg-muted',
                  )}
                >
                  <span>
                    {student.name}
                    <span className="block text-xs font-semibold text-muted-foreground">{student.grade || ''}</span>
                  </span>
                  <Badge className={cn('rounded-lg font-black', inGroup ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                    {inGroup ? 'في المجموعة' : 'إضافة'}
                  </Badge>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
