'use client';
import { useEffect, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { useAdmin } from '@/hooks/use-admin';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Loader2, TicketPercent, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function AdminPromoPage() {
  const firestore = useFirestore();
  const { isAdmin, isLoading } = useAdmin();
  const { toast } = useToast();
  const router = useRouter();
  const [codes, setCodes] = useState<any[]>([]);
  const [code, setCode] = useState('');
  const [percent, setPercent] = useState('10');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!isLoading && !isAdmin) router.push('/'); }, [isAdmin, isLoading, router]);
  useEffect(() => {
    if (!firestore || !isAdmin) return;
    return onSnapshot(collection(firestore, 'promoCodes'), (snap) => {
      setCodes(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, () => {});
  }, [firestore, isAdmin]);
  const create = async () => {
    const clean = code.trim().toUpperCase();
    const pct = Math.min(100, Math.max(1, Number(percent) || 0));
    if (!firestore || !clean) return;
    setBusy(true);
    try {
      await addDoc(collection(firestore, 'promoCodes'),
        { code: clean, percent: pct, active: true, createdAt: serverTimestamp() });
      setCode(''); toast({ title: 'اتعمل كود الخصم' });
    } catch { toast({ variant: 'destructive', title: 'فشل إنشاء الكود' }); }
    setBusy(false);
  };
  if (isLoading) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin" /></div>;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 pb-20">
      <div className="flex items-center gap-3">
        <Button variant="outline" className="rounded-xl" onClick={() => router.push('/admin')}><ArrowRight className="h-4 w-4" /></Button>
        <h1 className="text-2xl font-black">أكواد الخصم ({codes.length})</h1>
      </div>
      <Card className="rounded-3xl border-0 bg-white shadow-sm">
        <CardContent className="space-y-4 p-6">
          <p className="flex items-center gap-2 font-black"><TicketPercent className="h-5 w-5 text-primary" /> كود خصم جديد لباقة المساعد</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input value={code} onChange={e => setCode(e.target.value)} placeholder="الكود" dir="ltr" className="h-12 rounded-2xl font-bold sm:col-span-2" />
            <Input value={percent} onChange={e => setPercent(e.target.value)} type="number" min={1} max={100} placeholder="النسبة %" className="h-12 rounded-2xl font-bold" />
          </div>
          <Button onClick={create} disabled={busy || !code.trim()} className="h-12 w-full rounded-2xl font-black">إنشاء الكود</Button>
        </CardContent>
      </Card>
      {codes.map((c) => (
        <Card key={c.id} className="rounded-3xl border-0 bg-white shadow-sm">
          <CardContent className="flex flex-wrap items-center gap-4 p-5">
            <code className="flex-1 text-lg font-black" dir="ltr">{c.code}</code>
            <Badge className="rounded-full font-black">خصم {c.percent}%</Badge>
            <Button variant="outline" className="rounded-xl font-black"
              onClick={() => firestore && updateDoc(doc(firestore, 'promoCodes', c.id), { active: !c.active })}>
              {c.active ? 'إيقاف' : 'تفعيل'}
            </Button>
            <Button variant="destructive" className="rounded-xl font-black"
              onClick={() => firestore && deleteDoc(doc(firestore, 'promoCodes', c.id))}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
