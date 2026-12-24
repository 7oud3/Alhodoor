'use client';
import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { collection, deleteDoc, doc, increment, onSnapshot, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { ref as rtdbRef, update as rtdbUpdate, get as rtdbGet } from 'firebase/database';
import { useDatabase, useFirestore, useUser } from '@/firebase';
import { useAdmin } from '@/hooks/use-admin';
import { useToast } from '@/hooks/use-toast';
import { isSuperAdminEmail } from '@/lib/constants';
import { createNotification } from '@/lib/notifications';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowRight, BadgeCheck, Ban, Check, GraduationCap, Loader2, ShieldCheck, Trash2, Wallet, X } from 'lucide-react';

const dt = (v: any) => v?.toDate ? v.toDate() : v?.seconds ? new Date(v.seconds * 1000) : v ? new Date(v) : null;
const fmt = (v: any) => { const d = dt(v); return d && !isNaN(d.getTime()) ? d.toLocaleString('ar-EG') : '—'; };
const money = (n: any) => `${(Number(n) || 0).toLocaleString('ar-EG')} ج.م`;
const WSTATUS: Record<string, string> = { pending: 'قيد المراجعة', approved: 'معتمد — ابعت الفلوس', paid: 'تم الإرسال', rejected: 'مرفوض' };

export default function AdminTeacherPage() {
  const teacherUid = useParams().teacherUid as string;
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const database = useDatabase();
  const { toast } = useToast();
  const { isAdmin, isSuperAdmin } = useAdmin();
  const [teacher, setTeacher] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [feePays, setFeePays] = useState<any[]>([]);
  const [subPays, setSubPays] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [walletAdj, setWalletAdj] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (isUserLoading) return;
    if (!isAdmin) { router.push('/'); return; }
    if (!firestore || !teacherUid) return;
    const subs = [
      onSnapshot(doc(firestore, 'users', teacherUid), s => { setTeacher(s.exists() ? { id: s.id, ...s.data() } : null); setLoading(false); }, () => setLoading(false)),
      onSnapshot(collection(firestore, `users/${teacherUid}/students`), s => setStudents(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(collection(firestore, `users/${teacherUid}/attendance`), s => setAttendance(s.docs.map(d => d.data())), () => {}),
      onSnapshot(collection(firestore, `users/${teacherUid}/exams`), s => setExams(s.docs.map(d => d.data())), () => {}),
      onSnapshot(collection(firestore, `users/${teacherUid}/payments`), s => setSubPays(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(query(collection(firestore, 'feePayments'), where('teacherId', '==', teacherUid)), s => setFeePays(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(query(collection(firestore, 'withdrawalRequests'), where('teacherId', '==', teacherUid)), s => setWithdrawals(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => {}),
    ];
    return () => subs.forEach(u => u());
  }, [firestore, isAdmin, isUserLoading, router, teacherUid]);

  const stats = useMemo(() => ({
    present: attendance.filter(a => a.status !== 'absent').length,
    absent: attendance.filter(a => a.status === 'absent').length,
    feesTotal: feePays.reduce((s, p) => s + (Number(p.amount) || 0), 0),
    feesNet: feePays.reduce((s, p) => s + (Number(p.netAmount ?? p.teacherAmount) || 0), 0),
    pendingW: withdrawals.filter(w => !w.status || w.status === 'pending').reduce((s, w) => s + (Number(w.amount) || 0), 0),
    paidW: withdrawals.filter(w => w.status === 'paid').reduce((s, w) => s + (Number(w.amount) || 0), 0),
  }), [attendance, feePays, withdrawals]);

  const upd = async (data: any, msg: string) => {
    try {
      await updateDoc(doc(firestore, 'users', teacherUid), data);
      // مزامنة التوثيق لصفحة البروفايل العامة على Realtime Database
      if ('isVerified' in data) {
        try {
          const snap = await rtdbGet(rtdbRef(database, `publicProfiles/${teacherUid}`));
          if (snap.exists()) {
            await rtdbUpdate(rtdbRef(database, `publicProfiles/${teacherUid}`), {
              isVerified: !!data.isVerified,
            });
          }
        } catch {}
        try {
          await rtdbUpdate(rtdbRef(database, `verifiedUsers/${teacherUid}`), {
            isVerified: !!data.isVerified,
          });
        } catch {}
      }
      toast({ title: msg });
    }
    catch { toast({ variant: 'destructive', title: 'تعذّر تنفيذ الإجراء' }); }
  };
  const setSub = (days: number) => upd({
    subscriptionPlan: days > 0 ? 'assistant' : 'free',
    subscriptionStatus: days > 0 ? 'active' : 'inactive',
    subscriptionExpiresAt: days > 0 ? new Date(Date.now() + days * 864e5) : null,
  }, days > 0 ? 'تم تفعيل الباقة 30 يوم' : 'تم إلغاء الباقة');
  const adjustWallet = async () => {
    const n = Number(walletAdj);
    if (!n) return;
    await upd({ walletBalance: increment(n) }, n > 0 ? 'تمت إضافة الرصيد' : 'تم خصم الرصيد');
    setWalletAdj('');
  };
  const actW = async (r: any, status: string) => {
    setBusy(r.id);
    try {
      if (status === 'paid') {
        const b = writeBatch(firestore);
        b.update(doc(firestore, 'withdrawalRequests', r.id), { status, paidAt: serverTimestamp(), reviewedBy: user?.email });
        b.update(doc(firestore, 'users', teacherUid), { walletBalance: increment(-Number(r.amount)) });
        await b.commit();
      } else await updateDoc(doc(firestore, 'withdrawalRequests', r.id), { status, reviewedAt: serverTimestamp(), reviewedBy: user?.email });
      void createNotification(firestore, teacherUid, {
        title: status === 'paid' ? 'تم إرسال فلوس السحب' : status === 'approved' ? 'تم اعتماد طلب السحب' : 'تم رفض طلب السحب',
        body: `طلب سحب ${Number(r.amount).toLocaleString('ar-EG')} ج.م: ${status === 'paid' ? 'تم الإرسال إلى محفظتك.' : status === 'approved' ? 'اتعتمد وهيتبعت قريب.' : 'اترفض، تواصل مع الدعم لو محتاج تفاصيل.'}`,
        type: status === 'rejected' ? 'warning' : 'withdrawal',
        href: '/wallet',
      });
      toast({ title: 'تم تحديث طلب السحب' });
    } catch { toast({ variant: 'destructive', title: 'تعذّر تحديث الطلب' }); }
    setBusy('');
  };

  if (isUserLoading || loading) return <div className="flex h-screen items-center justify-center"><Loader2 className="h-10 w-10 animate-spin" /></div>;
  if (!isAdmin) return null;
  if (!teacher) return <div className="py-20 text-center font-black">المعلم مش موجود</div>;
  const isMain = isSuperAdminEmail(teacher.email);
  const sortedW = [...withdrawals].sort((a, b) => (dt(b.createdAt)?.getTime() || 0) - (dt(a.createdAt)?.getTime() || 0));
  const sortedP = [...feePays].sort((a, b) => (dt(b.createdAt)?.getTime() || 0) - (dt(a.createdAt)?.getTime() || 0));

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pb-20">
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="outline" className="rounded-xl" onClick={() => router.push('/admin')}><ArrowRight className="h-4 w-4" /></Button>
        {teacher.photoURL && <img src={teacher.photoURL} alt="" className="h-16 w-16 rounded-2xl object-cover" />}
        <div className="flex-1">
          <h1 className="flex items-center gap-2 text-2xl font-black">{teacher.displayName || teacher.name || 'معلم'} {teacher.isVerified && <BadgeCheck className="h-6 w-6 fill-blue-500 text-white" />}</h1>
          <p className="font-bold text-muted-foreground" dir="ltr">{teacher.email}</p>
          <p className="text-sm font-bold text-muted-foreground">مسجل من: {fmt(teacher.createdAt)} • الباقة: {teacher.subscriptionStatus === 'active' ? 'مساعد بشري مفعّلة' : 'مجانية'}{teacher.subscriptionExpiresAt ? ` حتى ${fmt(teacher.subscriptionExpiresAt)}` : ''}</p>
        </div>
        <div className="flex gap-2">
          {isMain && <Badge className="rounded-full font-black">الأدمن الرئيسي</Badge>}
          {teacher.role === 'admin' && !isMain && <Badge className="rounded-full font-black">أدمن</Badge>}
          {teacher.isBlocked && <Badge variant="destructive" className="rounded-full font-black">محظور</Badge>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[['الطلاب', students.length], ['حضور', stats.present], ['غياب', stats.absent], ['امتحانات', exams.length],
          ['رصيد المحفظة', money(teacher.walletBalance)], ['مدفوعات أولياء الأمور', money(stats.feesTotal)],
          ['سحب معلّق', money(stats.pendingW)], ['سحب تم إرساله', money(stats.paidW)]].map(([l, v]: any) => (
          <Card key={l} className="rounded-3xl border-0 bg-white shadow-sm"><CardContent className="p-5">
            <p className="text-[11px] font-black text-slate-400">{l}</p><p className="text-2xl font-black">{v}</p>
          </CardContent></Card>
        ))}
      </div>

      <Card className="rounded-3xl border-0 bg-white shadow-sm"><CardContent className="space-y-4 p-6">
        <h2 className="flex items-center gap-2 font-black"><ShieldCheck className="h-5 w-5 text-primary" /> التحكم الكامل في الحساب</h2>
        <div className="flex flex-wrap gap-2">
          {!isMain && <Button variant="outline" className="rounded-xl font-black" onClick={() => upd({ isBlocked: !teacher.isBlocked }, teacher.isBlocked ? 'تم إلغاء الحظر' : 'تم الحظر')}><Ban className="ml-1 h-4 w-4" />{teacher.isBlocked ? 'إلغاء الحظر' : 'حظر الحساب'}</Button>}
          <Button variant="outline" className="rounded-xl font-black" onClick={() => upd({ isVerified: !teacher.isVerified }, 'تم تحديث التوثيق')}><BadgeCheck className="ml-1 h-4 w-4" />{teacher.isVerified ? 'إلغاء التوثيق' : 'توثيق الحساب'}</Button>
          {isSuperAdmin && !isMain && <Button variant="outline" className="rounded-xl border-amber-300 font-black" onClick={() => upd({ role: teacher.role === 'admin' ? 'user' : 'admin' }, 'تم تحديث الصلاحية')}>{teacher.role === 'admin' ? 'تنزيل لمستخدم' : 'ترقية لأدمن'}</Button>}
          <Button className="rounded-xl font-black" onClick={() => setSub(30)}>تفعيل باقة المساعد 30 يوم</Button>
          <Button variant="outline" className="rounded-xl font-black" onClick={() => setSub(0)}>إلغاء الباقة</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Wallet className="h-5 w-5 text-primary" />
          <Input value={walletAdj} onChange={e => setWalletAdj(e.target.value)} type="number" placeholder="مبلغ (+ إضافة / − خصم)" className="h-11 w-56 rounded-xl font-bold" />
          <Button className="rounded-xl font-black" onClick={adjustWallet}>تعديل رصيد المحفظة</Button>
          <span className="font-bold text-muted-foreground">الرصيد الحالي: {money(teacher.walletBalance)}</span>
        </div>
      </CardContent></Card>

      <Tabs defaultValue="withdrawals">
        <TabsList className="mb-6 flex h-auto w-full justify-start gap-1 overflow-x-auto rounded-2xl bg-slate-100 p-1.5">
          <TabsTrigger value="withdrawals" className="flex-1 rounded-xl px-6 py-3 font-black sm:flex-initial">السحب ({withdrawals.length})</TabsTrigger>
          <TabsTrigger value="payments" className="flex-1 rounded-xl px-6 py-3 font-black sm:flex-initial">الدفع ({feePays.length})</TabsTrigger>
          <TabsTrigger value="students" className="flex-1 rounded-xl px-6 py-3 font-black sm:flex-initial">الطلاب ({students.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="withdrawals" className="space-y-3">
          {sortedW.length === 0 && <p className="py-10 text-center font-black text-muted-foreground">مفيش طلبات سحب</p>}
          {sortedW.map(r => (
            <Card key={r.id} className="rounded-2xl"><CardContent className="flex flex-wrap items-center gap-4 p-5">
              <div className="min-w-48 flex-1">
                <p className="font-black">{r.method} — <span dir="ltr">{r.number}</span></p>
                <p className="text-sm font-bold text-muted-foreground">{fmt(r.createdAt)}</p>
              </div>
              <p className="text-xl font-black">{money(r.amount)}</p>
              <Badge className="rounded-full font-black">{WSTATUS[r.status || 'pending']}</Badge>
              {(!r.status || r.status === 'pending') && <>
                <Button className="rounded-xl font-black" disabled={busy === r.id} onClick={() => actW(r, 'approved')}><Check className="ml-1 h-4 w-4" /> موافقة</Button>
                <Button variant="destructive" className="rounded-xl font-black" disabled={busy === r.id} onClick={() => actW(r, 'rejected')}><X className="ml-1 h-4 w-4" /> رفض</Button>
              </>}
              {r.status === 'approved' && <Button className="rounded-xl bg-green-600 font-black text-white" disabled={busy === r.id} onClick={() => actW(r, 'paid')}>تم إرسال الفلوس</Button>}
            </CardContent></Card>
          ))}
        </TabsContent>

        <TabsContent value="payments">
          <Card className="overflow-hidden rounded-3xl border-0 bg-white shadow-sm"><CardContent className="p-0">
            <Table><TableHeader className="bg-muted/50"><TableRow>
              <TableHead className="px-6 text-right">الطالب</TableHead><TableHead className="text-right">المبلغ</TableHead>
              <TableHead className="text-right">الصافي للمعلم</TableHead><TableHead className="px-6 text-right">التاريخ</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {sortedP.map(p => <TableRow key={p.id}>
                <TableCell className="px-6 font-bold">{p.studentName || p.studentId || '—'}</TableCell>
                <TableCell>{money(p.amount)}</TableCell>
                <TableCell>{money(p.netAmount ?? p.teacherAmount)}</TableCell>
                <TableCell className="px-6">{fmt(p.createdAt)}</TableCell>
              </TableRow>)}
              {sortedP.length === 0 && <TableRow><TableCell colSpan={4} className="py-10 text-center font-black text-muted-foreground">مفيش مدفوعات أولياء أمور لسه — تسجيلات الرسوم اليدوية: {subPays.length}</TableCell></TableRow>}
            </TableBody></Table>
          </CardContent></Card>
        </TabsContent>

        <TabsContent value="students">
          <Card className="overflow-hidden rounded-3xl border-0 bg-white shadow-sm"><CardContent className="p-0">
            <Table><TableHeader className="bg-muted/50"><TableRow>
              <TableHead className="px-6 text-right">اسم الطالب</TableHead><TableHead className="text-right">الكود</TableHead>
              <TableHead className="text-right">المرحلة</TableHead><TableHead className="px-6 text-center">حذف</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {students.map(s => <TableRow key={s.id}>
                <TableCell className="px-6 font-bold">{s.name}</TableCell>
                <TableCell>{s.code || s.studentCode || '—'}</TableCell>
                <TableCell>{s.grade}</TableCell>
                <TableCell className="px-6 text-center">
                  <Button variant="ghost" size="icon" className="text-rose-500" onClick={async () => { await deleteDoc(doc(firestore, `users/${teacherUid}/students`, s.id)); toast({ title: 'تم الحذف' }); }}>
                    <Trash2 className="h-5 w-5" /></Button>
                </TableCell>
              </TableRow>)}
              {students.length === 0 && <TableRow><TableCell colSpan={4} className="py-10 text-center font-black text-muted-foreground"><GraduationCap className="mx-auto mb-2 h-8 w-8" />مفيش طلاب</TableCell></TableRow>}
            </TableBody></Table>
          </CardContent></Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
