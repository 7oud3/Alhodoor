'use client';
import { notifyPlatformEvent } from '@/lib/telegram-events';
import { useEffect, useState } from 'react';
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { useAdmin } from '@/hooks/use-admin';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Copy, Dices, Loader2, TicketPercent, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function AdminPromoPage() {
  const firestore = useFirestore();
  const { isAdmin, isLoading } = useAdmin();
  const { toast } = useToast();
  const router = useRouter();
  const [codes, setCodes] = useState<any[]>([]);
  const [code, setCode] = useState('');
  const [percent, setPercent] = useState('10');
  const [maxUses, setMaxUses] = useState('0');
  const [expires, setExpires] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!isLoading && !isAdmin) router.push('/'); }, [isAdmin, isLoading, router]);
  useEffect(() => {
    if (!firestore || !isAdmin) return;
    return onSnapshot(collection(firestore, 'promoCodes'), (snap) => {
      setCodes(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    }, () => {});
  }, [firestore, isAdmin]);
  const generate = () => setCode('CN-' + Math.random().toString(36).slice(2, 8).toUpperCase());
  const create = async () => {
    const clean = code.trim().toUpperCase().replace(/\s+/g, '-');
    const pct = Math.min(100, Math.max(1, Number(percent) || 0));
    if (!firestore || !clean) return;
    setBusy(true);
    try {
      await setDoc(doc(firestore, 'promoCodes', clean), {
        code: clean, percent: pct, discount: pct, active: true,
        maxUses: Math.max(0, Number(maxUses) || 0), usedCount: 0, usedBy: [],
        expiresAt: expires ? Timestamp.fromDate(new Date(expires + 'T23:59:59')) : null,
        createdAt: serverTimestamp(),
      });
      notifyPlatformEvent('promo_created', `الكود: ${clean} — خصم ${pct}%`);
      setCode(''); toast({ title: 'اتعمل البرومو كود ✅', description: 'المستخدم يكتبه في صفحة الشراء أو الدفع.' });
    } catch { toast({ variant: 'destructive', title: 'فشل إنشاء الكود' }); }
    setBusy(false);
  };
  if (isLoading) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin" /></div>;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 pb-20">
      <div className="flex items-center gap-3">
        <Button variant="outline" className="rounded-xl" onClick={() => router.push('/admin')}><ArrowRight className="h-4 w-4" /></Button>
        <h1 className="text-2xl font-black">البرومو كود ({codes.length})</h1>
      </div>
      <Card className="rounded-3xl border-0 bg-white shadow-sm">
        <CardContent className="space-y-4 p-6">
          <p className="flex items-center gap-2 font-black"><TicketPercent className="h-5 w-5 text-primary" /> برومو كود جديد لباقة المساعد — زي NodeLink</p>
          <p className="text-sm font-bold text-muted-foreground">المستخدم بيكتبه في صفحة الشراء أو الدفع فيتخصم من السعر، وكل مستخدم يقدر يستخدمه مرة واحدة بس.</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex gap-2">
              <Input value={code} onChange={e => setCode(e.target.value)} placeholder="الكود مثال CN-WELCOME" dir="ltr" className="h-12 rounded-2xl font-bold" />
              <Button type="button" variant="outline" className="h-12 rounded-2xl" onClick={generate} title="توليد كود"><Dices className="h-5 w-5" /></Button>
            </div>
            <Input value={percent} onChange={e => setPercent(e.target.value)} type="number" min={1} max={100} placeholder="نسبة الخصم %" className="h-12 rounded-2xl font-bold" />
            <Input value={maxUses} onChange={e => setMaxUses(e.target.value)} type="number" min={0} placeholder="حد الاستخدام (0 = بدون حد)" className="h-12 rounded-2xl font-bold" />
            <Input value={expires} onChange={e => setExpires(e.target.value)} type="date" className="h-12 rounded-2xl font-bold" />
          </div>
          <p className="text-xs font-bold text-muted-foreground">حد الاستخدام: عدد مرات استخدام الكود كلها (0 يعني بدون حد). تاريخ الانتهاء اختياري. خصم 100% بيفعّل الباقة مجاناً.</p>
          <Button onClick={create} disabled={busy || !code.trim()} className="h-12 w-full rounded-2xl font-black">إنشاء البرومو كود</Button>
        </CardContent>
      </Card>
      {codes.map((c) => {
        const pct = c.percent ?? c.discount ?? 0;
        const exp = c.expiresAt?.toDate ? c.expiresAt.toDate() : null;
        const expired = exp && exp < new Date();
        return (
          <Card key={c.id} className="rounded-3xl border-0 bg-white shadow-sm">
            <CardContent className="flex flex-wrap items-center gap-3 p-5">
              <code className="text-lg font-black" dir="ltr">{c.code || c.id}</code>
              <Button size="sm" variant="ghost" className="rounded-xl" onClick={() => { navigator.clipboard?.writeText(c.code || c.id); toast({ title: 'اتنسخ الكود ✅' }); }}><Copy className="h-4 w-4" /></Button>
              <Badge className="rounded-full font-black">خصم {pct}%</Badge>
              <Badge variant="outline" className="rounded-full font-black">اتستخدم {c.usedCount || 0}{c.maxUses ? ` / ${c.maxUses}` : ''}</Badge>
              {exp && <Badge variant={expired ? 'destructive' : 'outline'} className="rounded-full font-black">{expired ? 'منتهي' : 'ينتهي'} {exp.toLocaleDateString('ar-EG')}</Badge>}
              <span className="flex-1" />
              <Button variant="outline" className="rounded-xl font-black" onClick={() => firestore && updateDoc(doc(firestore, 'promoCodes', c.id), { active: c.active === false })}>
                {c.active === false ? 'تفعيل' : 'إيقاف'}
              </Button>
              <Button variant="destructive" className="rounded-xl font-black" onClick={() => firestore && deleteDoc(doc(firestore, 'promoCodes', c.id))}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
