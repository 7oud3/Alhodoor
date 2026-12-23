'use client';
import { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { useAdmin } from '@/hooks/use-admin';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ArrowRight, Loader2, Megaphone } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function AdminAdsPage() {
  const firestore = useFirestore();
  const { isAdmin, isLoading } = useAdmin();
  const { toast } = useToast();
  const router = useRouter();
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (!isLoading && !isAdmin) router.push('/'); }, [isAdmin, isLoading, router]);
  useEffect(() => {
    if (!firestore || !isAdmin) return;
    return onSnapshot(doc(firestore, 'appConfig', 'global'), (snap) => {
      const d = snap.data() || {};
      setText(d.adBannerText || ''); setUrl(d.adBannerUrl || ''); setEnabled(!!d.adBannerEnabled);
    });
  }, [firestore, isAdmin]);
  const save = async () => {
    if (!firestore) return;
    setSaving(true);
    try {
      await setDoc(doc(firestore, 'appConfig', 'global'),
        { adBannerText: text.trim(), adBannerUrl: url.trim(), adBannerEnabled: enabled && !!text.trim() }, { merge: true });
      toast({ title: 'اتحفظ الإعلان' });
    } catch { toast({ variant: 'destructive', title: 'فشل الحفظ' }); }
    setSaving(false);
  };
  if (isLoading) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin" /></div>;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 pb-20">
      <div className="flex items-center gap-3">
        <Button variant="outline" className="rounded-xl" onClick={() => router.push('/admin')}><ArrowRight className="h-4 w-4" /></Button>
        <h1 className="text-2xl font-black">الإعلانات</h1>
      </div>
      <Card className="rounded-3xl border-0 bg-white shadow-sm">
        <CardContent className="space-y-4 p-6">
          <p className="flex items-center gap-2 font-black"><Megaphone className="h-5 w-5 text-primary" /> شريط إعلان يظهر أعلى المنصة لكل المستخدمين</p>
          <Input value={text} onChange={e => setText(e.target.value)} placeholder="نص الإعلان" className="h-12 rounded-2xl font-bold" />
          <Input value={url} onChange={e => setUrl(e.target.value)} placeholder="رابط الإعلان (اختياري)" dir="ltr" className="h-12 rounded-2xl font-bold" />
          <label className="flex cursor-pointer items-center gap-3 font-black">
            <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} className="h-5 w-5" />
            تفعيل الإعلان
          </label>
          {enabled && text.trim() && (
            <div className="rounded-2xl bg-primary p-4 text-center font-black text-white">{text}</div>
          )}
          <Button onClick={save} disabled={saving} className="h-12 w-full rounded-2xl font-black">
            {saving ? <Loader2 className="animate-spin" /> : 'حفظ الإعلان'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
