'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { ArrowRight, CheckCircle2, Copy, Link2, Loader2, MessageCircle, Share2, ShieldCheck, TicketPercent, Wallet, XCircle } from 'lucide-react';
import { WALLET_METHOD_LIST, createPayment, normalizeEgyptianMobile, paymentStatus, validatePromo, payWithPlatformWallet, workerErrorMessage, type PromoResult, type WalletMethod } from '@/lib/worker';

const SUPPORT_WHATSAPP = '201550729858';
type Step = 'choose' | 'waiting' | 'success' | 'rejected';

export default function PayPage() {
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const userRef = useMemoFirebase(() => (user ? doc(firestore, 'users', user.uid) : null), [user, firestore]);
  const { data: userProfile } = useDoc<{ walletBalance?: number }>(userRef);
  const [pendingWithdrawals, setPendingWithdrawals] = useState(0);
  const [walletBusy, setWalletBusy] = useState(false);
  const walletKeyRef = useRef('');
  const { toast } = useToast();
  const [step, setStep] = useState<Step>('choose');
  const [method, setMethod] = useState<WalletMethod>('vf_cash');
  const [number, setNumber] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState('');
  const [message, setMessage] = useState('');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [forUid, setForUid] = useState('');
  const [payLink, setPayLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState<PromoResult | null>(null);
  const [promoError, setPromoError] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const finalAmount = promo ? promo.amount : 100;
  useEffect(() => { const q = new URLSearchParams(window.location.search); setForUid(q.get('for') || ''); const pc = q.get('promo') || ''; if (pc) setPromoInput(pc); }, []);

  useEffect(() => {
    if (!user) { setPendingWithdrawals(0); return; }
    const unsubscribe = onSnapshot(
      query(collection(firestore, 'withdrawalRequests'), where('teacherId', '==', user.uid)),
      (snapshot) => {
        let total = 0;
        snapshot.docs.forEach((d) => {
          const data = d.data() as { amount?: unknown; status?: unknown };
          if (!data.status || data.status === 'pending') {
            total += typeof data.amount === 'number' && Number.isFinite(data.amount) ? data.amount : 0;
          }
        });
        setPendingWithdrawals(total);
      },
      () => setPendingWithdrawals(0),
    );
    return unsubscribe;
  }, [user, firestore]);

  const stop = useCallback(() => { if (timer.current) clearInterval(timer.current); timer.current = null; }, []);
  useEffect(() => stop, [stop]);

  const check = useCallback(async (ref: string) => {
    try {
      const r = await paymentStatus(ref);
      if (r.message) setMessage(r.message);
      if (r.status === 'completed') { stop(); setStep('success'); }
      if (r.status === 'rejected') { stop(); setStep('rejected'); }
    } catch { /* نكمل المحاولة */ }
  }, [stop]);

  const applyPromo = async () => {
    if (!promoInput.trim() || promoBusy) return;
    setPromoBusy(true); setPromoError('');
    try { setPromo(await validatePromo(promoInput, forUid || user?.uid)); }
    catch (e) { setPromo(null); setPromoError(workerErrorMessage(e)); }
    finally { setPromoBusy(false); }
  };

  const pay = async () => {
    const payerUid = forUid || user?.uid;
    if (!payerUid || busy) return;
    const normalized = normalizeEgyptianMobile(number);
    if (!normalized && finalAmount > 0) { setError('أدخل رقم محفظة مصري صحيح مكوّناً من 11 رقماً يبدأ بـ 01.'); return; }
    setError(''); setBusy(true);
    try {
      const r = await createPayment({ uid: payerUid, plan: 'assistant', number: normalized || '', method, promoCode: promo?.code });
      if (r.free) { setReference(r.reference); setMessage(r.message); setStep('success'); return; }
      setReference(r.reference); setMessage(r.message); setStep('waiting');
      timer.current = setInterval(() => void check(r.reference), 10000);
      void check(r.reference);
    } catch (e) {
      toast({ variant: 'destructive', title: 'تعذّر إنشاء طلب الدفع', description: workerErrorMessage(e) });
    } finally { setBusy(false); }
  };

  const walletBalance = typeof userProfile?.walletBalance === 'number' && Number.isFinite(userProfile.walletBalance) ? userProfile.walletBalance : 0;
  const availableWalletBalance = Math.max(walletBalance - pendingWithdrawals, 0);
  const isOwnAccount = Boolean(user && (!forUid || forUid === user.uid));
  const canPayFromWallet = isOwnAccount && availableWalletBalance >= finalAmount;

  const payFromWallet = async () => {
    if (!user || !canPayFromWallet || walletBusy) return;
    setWalletBusy(true); setError('');
    try {
      if (!walletKeyRef.current) walletKeyRef.current = crypto.randomUUID();
      const r = await payWithPlatformWallet({
        uid: user.uid,
        plan: 'assistant',
        idToken: await user.getIdToken(),
        idempotencyKey: walletKeyRef.current,
        promoCode: promo?.code,
      });
      walletKeyRef.current = '';
      setReference(r.reference); setMessage(r.message); setStep('success');
      toast({ title: 'تم الشراء من رصيد محفظتك ✅', description: r.message });
    } catch (e) {
      toast({ variant: 'destructive', title: 'تعذّر الدفع من رصيد المحفظة', description: workerErrorMessage(e) });
    } finally { setWalletBusy(false); }
  };

  const createPayLink = async () => {
    if (!user) return;
    const link = `${window.location.origin}/pay?for=${encodeURIComponent(user.uid)}`;
    setPayLink(link);
    try { await navigator.clipboard.writeText(link); setCopied(true); toast({ title: 'رابط الدفع اتنسخ ✅', description: 'ابعته لأي حد يدفعلك باقة المساعد.' }); }
    catch { toast({ title: 'رابط الدفع جاهز', description: 'انسخه من تحت وشاركه.' }); }
  };
  const sharePayLink = async () => {
    const link = payLink || `${window.location.origin}/pay?for=${encodeURIComponent(user?.uid || '')}`;
    if (navigator.share) { try { await navigator.share({ title: 'رابط دفع الحضور', text: 'ادفع باقة المساعد البشري في منصة الحضور من الرابط ده:', url: link }); } catch { /* اتلغت المشاركة */ } }
    else void createPayLink();
  };
  const whatsappText = encodeURIComponent(`أهلاً، عايز أدفع باقة المساعد البشري (100 ج.م) في منصة الحضور.${reference ? ` الرقم المرجعي: ${reference}` : ''}${user?.email ? ` حسابي: ${user.email}` : ''}`);
  const whatsappButton = (
    <Button asChild className="h-12 w-full rounded-xl bg-[#25D366] font-black text-white hover:bg-[#1eb85a]">
      <a href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${whatsappText}`} target="_blank" rel="noopener noreferrer">
        <MessageCircle className="ml-2 h-5 w-5" /> ادفع عن طريق واتساب الدعم
      </a>
    </Button>
  );

  if (isUserLoading) return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;
  if (!user && !forUid) return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-6 px-4 text-center">
      <Button type="button" variant="outline" onClick={() => router.push('/')} className="h-12 rounded-2xl px-5 font-black"><ArrowRight className="ml-2 h-5 w-5" /> الرجوع للمنصة</Button>
      <ShieldCheck className="h-16 w-16 text-amber-500" />
      <h1 className="text-2xl font-black">سجّل دخولك الأول عشان تدفع</h1>
      <Button onClick={() => router.push('/login')} className="h-12 rounded-xl px-8 font-black">تسجيل الدخول</Button>
      {whatsappButton}
    </div>
  );

  return (
    <div className="mx-auto min-h-screen w-full max-w-3xl px-4 py-6 sm:py-10">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={() => router.push(user ? '/dashboard' : '/')} className="h-12 rounded-2xl px-5 font-black shadow-sm">
          <ArrowRight className="ml-2 h-5 w-5" /> الرجوع للمنصة
        </Button>
        <span className="font-black text-muted-foreground">منصة الحضور</span>
      </div>
      <Card className="rounded-3xl">
        <CardHeader className="text-center">
          <Wallet className="mx-auto h-12 w-12 text-primary" />
          <CardTitle className="text-2xl font-black">صفحة الدفع</CardTitle>
          <p className="font-bold text-muted-foreground">باقة المساعد البشري — {promo ? <><span className="line-through">100</span> {finalAmount}</> : 100} ج.م / 30 يوم</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {step === 'choose' && (<>
            {forUid && !user && <p className="rounded-xl bg-primary/10 p-3 text-center font-black text-primary">أنت بتدفع باقة المساعد لحساب معلم على منصة الحضور</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border-2 border-primary/30 p-4 text-center">
                <Link2 className="mx-auto mb-2 h-8 w-8 text-primary" />
                <p className="mb-1 font-black">إنشاء رابط دفع</p>
                <p className="mb-3 text-sm font-bold text-muted-foreground">اعمل رابط وشاركه، وأي حد يفتحه يقدر يدفعلك.</p>
                <div className="flex gap-2">
                  <Button type="button" onClick={createPayLink} disabled={!user} className="h-11 flex-1 rounded-xl font-black"><Copy className="ml-1 h-4 w-4" /> {copied ? 'اتنسخ ✅' : 'انسخ الرابط'}</Button>
                  <Button type="button" variant="outline" onClick={sharePayLink} disabled={!user} className="h-11 rounded-xl font-black"><Share2 className="h-4 w-4" /></Button>
                </div>
                {payLink && <p dir="ltr" className="mt-2 break-all text-xs font-bold text-muted-foreground">{payLink}</p>}
              </div>
              <div className="rounded-2xl border-2 border-[#25D366]/40 p-4 text-center">
                <MessageCircle className="mx-auto mb-2 h-8 w-8 text-[#25D366]" />
                <p className="mb-1 font-black">الدفع عبر واتساب</p>
                <p className="mb-3 text-sm font-bold text-muted-foreground">كلّم الدعم على واتساب وادفع من خلاله مباشرة.</p>
                {whatsappButton}
              </div>
            </div>
            {isOwnAccount && (
              <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/5 p-4">
                <p className="flex items-center gap-2 font-black">
                  <Wallet className="h-6 w-6 text-emerald-600" />
                  ادفع من رصيد محفظتك على المنصة
                </p>
                <p className="mt-1 font-bold text-muted-foreground">
                  رصيدك المتاح: <span className="font-black text-emerald-600">{availableWalletBalance} ج.م</span>
                  {pendingWithdrawals > 0 ? ` (من أصل ${walletBalance} ج.م، و${pendingWithdrawals} ج.م في طلبات سحب قيد المراجعة)` : ''}
                </p>
                <Button type="button" onClick={payFromWallet} disabled={!canPayFromWallet || walletBusy || busy}
                  className="mt-3 h-14 w-full rounded-2xl bg-emerald-600 text-lg font-black shadow-lg shadow-emerald-600/20 hover:bg-emerald-700">
                  {walletBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Wallet className="ml-2 h-5 w-5" />}
                  {walletBusy ? 'جاري الخصم والتفعيل…' : canPayFromWallet ? `اشتري بـ${finalAmount} ج.م من رصيدي` : 'رصيدك مش كافي للشراء من المحفظة'}
                </Button>
              </div>
            )}
            <p className="text-center font-black text-muted-foreground">أو ادفع دلوقتي بالمحفظة الإلكترونية:</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {WALLET_METHOD_LIST.map((m) => (
                <Button key={m.id} type="button" variant={method === m.id ? 'default' : 'outline'} className="h-14 rounded-2xl font-black" onClick={() => setMethod(m.id)}>{m.name}</Button>
              ))}
              <Button asChild className="h-14 rounded-2xl bg-[#25D366] font-black text-white shadow-lg shadow-[#25D366]/25 hover:bg-[#1eb85a]">
                <a href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${whatsappText}`} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="ml-1 h-5 w-5" /> واتساب الدعم
                </a>
              </Button>
            </div>
            <div className="rounded-2xl border-2 border-dashed border-primary/40 p-4">
              <p className="mb-2 flex items-center gap-2 font-black"><TicketPercent className="h-5 w-5 text-primary" /> عندك برومو كود؟</p>
              <div className="flex gap-2">
                <Input value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="اكتب البرومو كود" dir="ltr" className="h-12 rounded-xl text-center font-black" />
                <Button type="button" onClick={applyPromo} disabled={promoBusy || !promoInput.trim()} className="h-12 rounded-xl px-6 font-black">
                  {promoBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : 'تطبيق'}
                </Button>
              </div>
              {promo && <p className="mt-2 font-black text-emerald-600">تم تطبيق خصم {promo.percent}% ✅ هتدفع {finalAmount} ج.م بس</p>}
              {promoError && <p className="mt-2 font-bold text-destructive">{promoError}</p>}
            </div>
            {finalAmount > 0 && <Input dir="ltr" inputMode="tel" placeholder="01xxxxxxxxx" value={number} onChange={(e) => setNumber(e.target.value)} className="h-12 rounded-xl text-center text-lg font-black" />}
            {error && <p className="text-center font-bold text-destructive">{error}</p>}
            <Button onClick={pay} disabled={busy} className="h-12 w-full rounded-xl font-black">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : finalAmount === 0 ? 'فعّل الباقة مجاناً بالبرومو كود ✅' : `ادفع ${finalAmount} ج.م بالمحفظة`}
            </Button>
          </>)}
          {step === 'waiting' && (
            <div className="space-y-3 text-center">
              <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
              <p className="font-black">أكّد العملية من محفظتك، وبنفحص الحالة تلقائياً…</p>
              {message && <p className="font-bold text-muted-foreground">{message}</p>}
              {reference && <p className="font-bold">الرقم المرجعي: <span dir="ltr">{reference}</span></p>}
              <Button variant="outline" className="h-11 rounded-xl font-black" onClick={() => void check(reference)}>فحص الحالة دلوقتي</Button>
            </div>
          )}
          {step === 'success' && (
            <div className="space-y-3 text-center">
              <CheckCircle2 className="mx-auto h-14 w-14 text-green-500" />
              <p className="text-xl font-black">تم الدفع بنجاح ✅</p>
              <p className="font-bold text-muted-foreground">الباقة هتتفعّل على حسابك تلقائياً خلال لحظات.</p>
              <Button className="h-11 rounded-xl font-black" onClick={() => router.push('/dashboard')}>روح للوحة التحكم</Button>
            </div>
          )}
          {step === 'rejected' && (
            <div className="space-y-3 text-center">
              <XCircle className="mx-auto h-14 w-14 text-destructive" />
              <p className="text-xl font-black">الدفع ما تمش</p>
              <Button className="h-11 rounded-xl font-black" onClick={() => setStep('choose')}>حاول تاني</Button>
            </div>
          )}
          {step !== 'choose' && <div className="border-t pt-4">{whatsappButton}</div>}
          <p className="text-center text-sm font-bold text-muted-foreground">للسحب من رصيدك روح <button className="text-primary underline" onClick={() => router.push('/wallet')}>المحفظة</button></p>
        </CardContent>
      </Card>
    </div>
  );
}
