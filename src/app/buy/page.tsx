'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useUser } from '@/firebase';
import { Input } from '@/components/ui/input';
import { validatePromo, workerErrorMessage, type PromoResult } from '@/lib/worker';
import { Loader2, TicketPercent } from 'lucide-react';
import { ArrowRight, CheckCircle2, MessageCircle, ShieldCheck, UserCheck, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const FEATURES = [
  'مساعد بشري يدير معاك المنصة لمدة 30 يوماً',
  'مساعدة في إعداد الطلاب والمجموعات والحضور',
  'متابعة الرسوم والتحصيل معاك خطوة بخطوة',
  'دعم مباشر عبر واتساب طوال فترة الاشتراك',
];

export default function BuyPage() {
  const { user } = useUser();
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState<PromoResult | null>(null);
  const [promoError, setPromoError] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const applyPromo = async () => {
    if (!promoInput.trim() || promoBusy) return;
    setPromoBusy(true); setPromoError('');
    try { setPromo(await validatePromo(promoInput, user?.uid)); }
    catch (e) { setPromo(null); setPromoError(workerErrorMessage(e)); }
    finally { setPromoBusy(false); }
  };
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <Button asChild variant="outline" className="h-12 w-fit rounded-xl px-6 font-black">
        <Link href="/plans"><ArrowRight className="ms-2 h-4 w-4" />الرجوع للباقات</Link>
      </Button>
      <Card className="overflow-hidden rounded-[2rem] border-2 border-emerald-500/60 shadow-2xl">
        <CardHeader className="bg-emerald-500/5 p-6 sm:p-8">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-xl shadow-emerald-500/20">
            <UserCheck className="h-8 w-8" />
          </div>
          <CardTitle className="text-3xl font-black">شراء باقة المساعد البشري</CardTitle>
          <p className="font-bold text-muted-foreground">كل مميزات المنصة مجاناً، والباقة دي بتضيف مساعداً بشرياً يدير معاك.</p>
          <div className="mt-3 flex items-end gap-2">
            {promo && <span className="text-2xl font-black tabular-nums text-muted-foreground line-through">100</span>}
            <span className="text-5xl font-black tabular-nums">{promo ? promo.amount : 100}</span>
            <span className="pb-1 font-bold text-muted-foreground">ج.م / 30 يوماً</span>
          </div>
        </CardHeader>
        <CardContent className="space-y-6 p-6 sm:p-8">
          <ul className="space-y-3">
            {FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-3 font-bold">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />{f}
              </li>
            ))}
          </ul>
          <div className="rounded-2xl border-2 border-dashed border-emerald-500/40 p-4">
            <p className="mb-2 flex items-center gap-2 font-black"><TicketPercent className="h-5 w-5 text-emerald-600" /> عندك برومو كود؟</p>
            <div className="flex gap-2">
              <Input value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="اكتب البرومو كود" dir="ltr" className="h-12 rounded-xl text-center font-black" />
              <Button type="button" onClick={applyPromo} disabled={promoBusy || !promoInput.trim()} className="h-12 rounded-xl px-6 font-black">
                {promoBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : 'تطبيق'}
              </Button>
            </div>
            {promo && <p className="mt-2 font-black text-emerald-600">تم تطبيق خصم {promo.percent}% ✅ السعر بقى {promo.amount} ج.م</p>}
            {promoError && <p className="mt-2 font-bold text-destructive">{promoError}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button asChild className="h-14 gap-2 rounded-2xl bg-emerald-600 text-lg font-black shadow-lg shadow-emerald-600/20 hover:bg-emerald-700">
              <Link href={promo ? `/pay?promo=${encodeURIComponent(promo.code)}` : '/pay'}><Wallet className="h-5 w-5" />ادفع الآن بالمحفظة</Link>
            </Button>
            <Button asChild variant="outline" className="h-14 gap-2 rounded-2xl text-lg font-black">
              <a href="https://wa.me/201550729858?text=%D8%A3%D9%87%D9%84%D8%A7%D9%8B%D8%8C%20%D8%A3%D8%B1%D9%8A%D8%AF%20%D8%B4%D8%B1%D8%A7%D8%A1%20%D8%A8%D8%A7%D9%82%D8%A9%20%D8%A7%D9%84%D9%85%D8%B3%D8%A7%D8%B9%D8%AF%20%D8%A7%D9%84%D8%A8%D8%B4%D8%B1%D9%8A%20%D9%81%D9%8A%20%D9%85%D9%86%D8%B5%D8%A9%20%D8%A7%D9%84%D8%AD%D8%B6%D9%88%D8%B1" target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-5 w-5 text-emerald-600" />اشتري عبر واتساب
              </a>
            </Button>
          </div>
          <p className="flex items-center justify-center gap-2 text-center text-sm font-bold text-muted-foreground">
            <ShieldCheck className="h-4 w-4" />الدفع بالمحفظة الإلكترونية والتفعيل تلقائي بعد التأكيد
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
