'use client';
import { notifyPlatformEvent } from '@/lib/telegram-events';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, doc, increment, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import { useAdmin } from '@/hooks/use-admin';
import { WALLET_METHODS, type WalletMethod } from '@/lib/worker';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { createNotification } from '@/lib/notifications';
import { ArrowRight, Check, Loader2, Wallet, X } from 'lucide-react';

interface Req { id: string; teacherId: string; amount: number; method: WalletMethod; number: string; status?: string; createdAt?: { seconds?: number }; }
const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'قيد المراجعة', cls: 'bg-amber-500' },
  approved: { label: 'معتمد — ابعت الفلوس', cls: 'bg-blue-500' },
  paid: { label: 'تم الإرسال', cls: 'bg-green-600' },
  rejected: { label: 'مرفوض', cls: 'bg-red-500' },
};

export default function AdminWithdrawalsPage() {
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [requests, setRequests] = useState<Req[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');
  const { isAdmin } = useAdmin();

  useEffect(() => {
    if (!isAdmin) return;
    const unsub = onSnapshot(collection(firestore, 'withdrawalRequests'), (snap) => {
      setRequests(snap.docs.map((d) => ({ ...(d.data() as Omit<Req, 'id'>), id: d.id })));
    });
    const unsubUsers = onSnapshot(collection(firestore, 'users'), (snap) => {
      const map: Record<string, string> = {};
      snap.docs.forEach((d) => { const v = d.data(); map[d.id] = v.name || v.displayName || v.email || d.id; });
      setNames(map);
    });
    return () => { unsub(); unsubUsers(); };
  }, [firestore, isAdmin]);

  const sorted = useMemo(() => [...requests].sort((a, b) =>
    ((b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)) ||
    ((a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1))), [requests]);
  const pendingTotal = requests.filter((r) => !r.status || r.status === 'pending').reduce((s, r) => s + (Number(r.amount) || 0), 0);

  const act = async (r: Req, status: string) => {
    setBusyId(r.id);
    try {
      if (status === 'paid') {
        // خصم الرصيد وتحديث الحالة معاً حتى لا يتكرر الخصم
        const batch = writeBatch(firestore);
        batch.update(doc(firestore, 'withdrawalRequests', r.id), { status, paidAt: serverTimestamp(), reviewedBy: user?.email });
        batch.update(doc(firestore, 'users', r.teacherId), { walletBalance: increment(-Number(r.amount)) });
        await batch.commit();
      } else {
        await updateDoc(doc(firestore, 'withdrawalRequests', r.id), { status, reviewedAt: serverTimestamp(), reviewedBy: user?.email });
      }
      notifyPlatformEvent('withdrawal_reviewed', `الحالة: ${status} — المبلغ: ${Number(r.amount)} جنيه`);
      void createNotification(firestore, r.teacherId, {
        title: status === 'paid' ? 'تم إرسال فلوس السحب' : status === 'approved' ? 'تم اعتماد طلب السحب' : 'تم رفض طلب السحب',
        body: status === 'paid'
          ? `تم إرسال ${Number(r.amount).toLocaleString('ar-EG')} ج.م إلى محفظتك.`
          : status === 'approved'
            ? `طلب سحب ${Number(r.amount).toLocaleString('ar-EG')} ج.م اتعتمد وهيتبعت قريب.`
            : `طلب سحب ${Number(r.amount).toLocaleString('ar-EG')} ج.م اترفض، تواصل مع الدعم لو محتاج تفاصيل.`,
        type: status === 'rejected' ? 'warning' : 'withdrawal',
        href: '/wallet',
      });
      toast({ title: status === 'paid' ? 'تم تسجيل الإرسال وخصم الرصيد' : status === 'approved' ? 'تم اعتماد الطلب' : 'تم رفض الطلب' });
    } catch {
      toast({ variant: 'destructive', title: 'تعذّر تحديث الطلب' });
    } finally { setBusyId(''); }
  };

  if (isUserLoading || !isAdmin) return <div className="flex h-screen items-center justify-center"><Loader2 className="h-10 w-10 animate-spin" /></div>;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pb-20">
      <div className="flex items-center gap-3">
        <Button variant="outline" className="rounded-xl" onClick={() => router.push('/admin')}><ArrowRight className="h-4 w-4" /></Button>
        <Wallet className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-2xl font-black">طلبات السحب</h1>
          <p className="font-bold text-muted-foreground">قيد المراجعة: {pendingTotal.toLocaleString('ar-EG')} ج.م — وافق، ابعت للمعلم، وبعدين علّم «تم الإرسال».</p>
        </div>
      </div>
      {sorted.length === 0 && <p className="py-16 text-center font-black text-muted-foreground">مفيش طلبات سحب لسه</p>}
      {sorted.map((r) => {
        const st = STATUS[r.status || 'pending'] || STATUS.pending;
        const date = r.createdAt?.seconds ? new Date(r.createdAt.seconds * 1000).toLocaleString('ar-EG') : '';
        return (
          <Card key={r.id} className="rounded-2xl"><CardContent className="flex flex-wrap items-center gap-4 p-5">
            <div className="min-w-48 flex-1">
              <p className="text-lg font-black">{names[r.teacherId] || r.teacherId}</p>
              <p className="font-bold text-muted-foreground">{WALLET_METHODS[r.method]?.name || r.method} — <span dir="ltr">{r.number}</span></p>
              {date && <p className="text-sm font-bold text-muted-foreground">{date}</p>}
            </div>
            <p className="text-2xl font-black">{Number(r.amount).toLocaleString('ar-EG')} ج.م</p>
            <Badge className={`${st.cls} text-white`}>{st.label}</Badge>
            <div className="flex gap-2">
              {(!r.status || r.status === 'pending') && (<>
                <Button className="rounded-xl font-black" disabled={busyId === r.id} onClick={() => act(r, 'approved')}><Check className="ml-1 h-4 w-4" /> موافقة</Button>
                <Button variant="destructive" className="rounded-xl font-black" disabled={busyId === r.id} onClick={() => act(r, 'rejected')}><X className="ml-1 h-4 w-4" /> رفض</Button>
              </>)}
              {r.status === 'approved' && (
                <Button className="rounded-xl bg-green-600 font-black text-white hover:bg-green-700" disabled={busyId === r.id} onClick={() => act(r, 'paid')}>تم إرسال الفلوس</Button>
              )}
            </div>
          </CardContent></Card>
        );
      })}
    </div>
  );
}
