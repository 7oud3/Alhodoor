'use client';
import { useEffect, useState } from 'react';
import { collection, onSnapshot, doc, setDoc, deleteDoc, addDoc, updateDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';

export default function AdminControls({ users }: { users: any[] }) {
  const firestore = useFirestore();
  const { toast } = useToast();
  const [promos, setPromos] = useState<any[]>([]);
  const [code, setCode] = useState(''); const [discount, setDiscount] = useState('10');
  const [broadcast, setBroadcast] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [adsEnabled, setAdsEnabled] = useState(true);

  useEffect(() => {
    if (!firestore) return;
    const u1 = onSnapshot(collection(firestore, 'promoCodes'), s => setPromos(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => {});
    const u2 = onSnapshot(doc(firestore, 'appConfig', 'global'), s => {
      const d: any = s.data() || {};
      setAnnouncement(d.announcement || ''); setAdsEnabled(d.adsEnabled !== false);
    }, () => {});
    return () => { u1(); u2(); };
  }, [firestore]);

  if (!firestore) return null;
  const ok = (t: string) => toast({ title: t });

  const grant = async (u: any, days: number) => {
    await updateDoc(doc(firestore, 'users', u.id), {
      hasAssistantPackage: days > 0,
      subscriptionPlan: days > 0 ? 'assistant' : 'free',
      subscriptionStatus: days > 0 ? 'active' : 'inactive',
      assistantExpiresAt: days > 0 ? Timestamp.fromDate(new Date(Date.now() + days * 864e5)) : null,
    }); ok(days > 0 ? 'تم تفعيل الباقة' : 'تم إلغاء الباقة');
  };

  return (
    <div className="grid gap-6">
      <Card className="rounded-3xl border-0 shadow-sm bg-white"><CardContent className="p-6 space-y-3">
        <h3 className="font-black text-lg">الاشتراكات</h3>
        {users.filter(u => !u.isAssistant).slice(0, 50).map(u => (
          <div key={u.id} className="flex flex-wrap items-center gap-2 border-b border-dashed pb-2">
            <span className="font-bold flex-1 min-w-40">{u.displayName || u.email}</span>
            <Badge variant={u.hasAssistantPackage ? 'default' : 'secondary'}>{u.hasAssistantPackage ? 'مساعد بشري' : 'مجاني'}</Badge>
            <Button size="sm" className="rounded-xl font-black" onClick={() => grant(u, 30)}>تفعيل 30 يوم</Button>
            <Button size="sm" variant="outline" className="rounded-xl font-black" onClick={() => grant(u, 0)}>إلغاء</Button>
          </div>))}
      </CardContent></Card>

      <Card className="rounded-3xl border-0 shadow-sm bg-white"><CardContent className="p-6 space-y-3">
        <h3 className="font-black text-lg">أكواد الخصم</h3>
        <div className="flex gap-2 flex-wrap">
          <Input value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="الكود" className="rounded-xl max-w-48 font-black" />
          <Input value={discount} onChange={e => setDiscount(e.target.value)} type="number" min="1" max="100" className="rounded-xl max-w-28 font-black" />
          <Button className="rounded-xl font-black" onClick={async () => {
            if (!code.trim()) return;
            const clean = code.trim().toUpperCase(); const pct = Math.min(100, Math.max(1, Number(discount) || 0)); await setDoc(doc(firestore, 'promoCodes', clean), { code: clean, percent: pct, discount: pct, active: true, maxUses: 0, usedCount: 0, usedBy: [], expiresAt: null, createdAt: serverTimestamp() });
            setCode(''); ok('تم إنشاء الكود');
          }}>إنشاء كود</Button>
        </div>
        {promos.map(p => (
          <div key={p.id} className="flex items-center gap-2 border-b border-dashed pb-2">
            <span className="font-black flex-1">{p.code} — خصم {p.percent ?? p.discount}% (اتستخدم {p.usedCount || 0}{p.maxUses ? `/${p.maxUses}` : ''})</span>
            <Button size="sm" variant="outline" className="rounded-xl font-black" onClick={() => updateDoc(doc(firestore, 'promoCodes', p.id), { active: !p.active })}>{p.active ? 'إيقاف' : 'تفعيل'}</Button>
            <Button size="sm" variant="destructive" className="rounded-xl font-black" onClick={() => deleteDoc(doc(firestore, 'promoCodes', p.id))}>حذف</Button>
          </div>))}
      </CardContent></Card>

      <Card className="rounded-3xl border-0 shadow-sm bg-white"><CardContent className="p-6 space-y-3">
        <h3 className="font-black text-lg">رسالة لكل المستخدمين</h3>
        <Input value={broadcast} onChange={e => setBroadcast(e.target.value)} placeholder="اكتب الرسالة..." className="rounded-xl font-bold" />
        <Button className="rounded-xl font-black" onClick={async () => {
          if (!broadcast.trim()) return;
          await addDoc(collection(firestore, 'adminBroadcasts'), { text: broadcast.trim(), createdAt: serverTimestamp() });
          setBroadcast(''); ok('تم إرسال الرسالة');
        }}>إرسال للكل</Button>
      </CardContent></Card>

      <Card className="rounded-3xl border-0 shadow-sm bg-white"><CardContent className="p-6 space-y-3">
        <h3 className="font-black text-lg">إعدادات المنصة والإعلانات</h3>
        <Input value={announcement} onChange={e => setAnnouncement(e.target.value)} placeholder="شريط إعلان أعلى المنصة (فارغ = مخفي)" className="rounded-xl font-bold" />
        <div className="flex gap-2 flex-wrap">
          <Button className="rounded-xl font-black" onClick={async () => { await setDoc(doc(firestore, 'appConfig', 'global'), { announcement }, { merge: true }); ok('تم حفظ الإعلان'); }}>حفظ الإعلان</Button>
          <Button variant="outline" className="rounded-xl font-black" onClick={async () => { const v = !adsEnabled; setAdsEnabled(v); await setDoc(doc(firestore, 'appConfig', 'global'), { adsEnabled: v }, { merge: true }); ok(v ? 'الإعلانات مفعلة' : 'الإعلانات موقوفة'); }}>
            {adsEnabled ? 'إيقاف الإعلانات' : 'تفعيل الإعلانات'}
          </Button>
          <Button variant="outline" className="rounded-xl font-black" onClick={() => {
            const csv = 'name,email,role,blocked\n' + users.map(u => [u.displayName || '', u.email || '', u.role || '', u.isBlocked ? 'yes' : 'no'].join(',')).join('\n');
            const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = 'alhodoor-users.csv'; a.click();
          }}>تصدير المستخدمين CSV</Button>
        </div>
      </CardContent></Card>
    </div>
  );
}
