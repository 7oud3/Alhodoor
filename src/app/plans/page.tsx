'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { doc } from 'firebase/firestore';
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Copy,
  Crown,
  Loader2,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wallet,
  XCircle,
  Zap,
} from 'lucide-react';

import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { PageHeader, PageHeaderTitle, PageHeaderDescription } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppConfig } from '@/hooks/use-app-config';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  createPayment,
  paymentStatus,
  normalizeEgyptianMobile,
  workerErrorMessage,
  PAYMENT_PLANS,
  WALLET_METHOD_LIST,
  WALLET_METHODS,
  type PaymentPlan,
  type WalletMethod,
} from '@/lib/worker';

type Step = 'choose' | 'pay' | 'waiting' | 'success' | 'rejected';

const POLL_INTERVAL_MS = 5000;
/** أقصى مدة انتظار تلقائي قبل إيقاف الـ polling وترك زر فحص يدوي (10 دقائق). */
const POLL_TIMEOUT_MS = 10 * 60 * 1000;

const PLAN_FEATURES: Record<'free' | PaymentPlan, string[]> = {
  free: [
    'تسجيل الحضور والغياب لطلابك',
    'إدارة بيانات الطلاب والمجموعات',
    'متابعة المصروفات الأساسية',
    'تقارير حضور بسيطة',
  ],
  pro: [
    'كل مزايا الباقة المجانية',
    'تقارير شهرية مفصلة لكل طالب',
    'متابعة مالية كاملة للمصروفات والمتأخرات',
    'إشعارات ورسائل لأولياء الأمور',
    'مساعد ذكي لتحليل الطلاب وصياغة الرسائل',
    'أولوية في الدعم الفني',
  ],
  assistant: [
    'مساعد مخصص لإدارة حسابك بالكامل',
    'تسجيل بيانات الطلاب الجدد نيابة عنك',
    'متابعة يومية للحضور والغياب بدقة',
    'تنظيم السجلات المالية وتحصيل الرسوم',
    'تواصل مباشر عبر WhatsApp على مدار الساعة',
    'تقارير أداء شهرية مرسلة لولي الأمر',
  ],
};

export default function PlansPage() {
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const { config } = useAppConfig();
  const { toast } = useToast();

  const userRef = useMemoFirebase(
    () => (user ? doc(firestore, 'users', user.uid) : null),
    [user, firestore],
  );
  const { data: userProfile } = useDoc<any>(userRef);

  const [step, setStep] = useState<Step>('choose');
  const [selectedPlan, setSelectedPlan] = useState<PaymentPlan>('pro');
  const [method, setMethod] = useState<WalletMethod>('vf_cash');
  const [number, setNumber] = useState('');
  const [numberError, setNumberError] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState(0);
  const [serverMessage, setServerMessage] = useState('');
  const [pollTimedOut, setPollTimedOut] = useState(false);

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollStartedAtRef = useRef(0);

  // تعبئة رقم المحفظة مسبقاً من رقم الهاتف المسجل في الحساب إن كان مصرياً صالحاً.
  useEffect(() => {
    if (!number && userProfile?.phone) {
      const normalized = normalizeEgyptianMobile(String(userProfile.phone));
      if (normalized) setNumber(normalized);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.phone]);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  const checkStatus = useCallback(
    async (ref: string): Promise<boolean> => {
      try {
        const result = await paymentStatus(ref);
        if (result.message) setServerMessage(result.message);
        if (result.status === 'completed') {
          stopPolling();
          setStep('success');
          toast({
            title: 'تم تفعيل اشتراكك بنجاح',
            description: 'أهلاً بك في باقتك الجديدة. يمكنك البدء فوراً.',
          });
          return true;
        }
        if (result.status === 'rejected') {
          stopPolling();
          setStep('rejected');
          return true;
        }
      } catch {
        // خطأ مؤقت في الشبكة أثناء الانتظار: نكمل المحاولة في الدورة التالية بصمت.
      }
      return false;
    },
    [stopPolling, toast],
  );

  const startPolling = useCallback(
    (ref: string) => {
      stopPolling();
      setPollTimedOut(false);
      pollStartedAtRef.current = Date.now();
      pollTimerRef.current = setInterval(async () => {
        if (Date.now() - pollStartedAtRef.current > POLL_TIMEOUT_MS) {
          stopPolling();
          setPollTimedOut(true);
          return;
        }
        await checkStatus(ref);
      }, POLL_INTERVAL_MS);
    },
    [checkStatus, stopPolling],
  );

  const handleCreatePayment = async () => {
    if (!user) return;
    const normalized = normalizeEgyptianMobile(number);
    if (!normalized) {
      setNumberError('أدخل رقم محفظة مصري صحيح مكوّناً من 11 رقماً يبدأ بـ 01.');
      return;
    }
    setNumberError('');
    setIsCreating(true);
    try {
      const result = await createPayment({
        uid: user.uid,
        plan: selectedPlan,
        number: normalized,
        method,
      });
      setReference(result.reference);
      setAmount(result.amount);
      setServerMessage(result.message);
      setStep('waiting');
      startPolling(result.reference);
      // فحص فوري أول مرة دون انتظار أول دورة.
      void checkStatus(result.reference);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'تعذّر إنشاء طلب الدفع',
        description: workerErrorMessage(error),
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleManualCheck = async () => {
    if (!reference) return;
    setIsChecking(true);
    const finished = await checkStatus(reference);
    if (!finished) {
      toast({
        title: 'الدفع ما زال قيد التأكيد',
        description: 'أكّد العملية من محفظتك ثم اضغط فحص الحالة مرة أخرى.',
      });
      // إعادة تشغيل الانتظار التلقائي إن كان قد توقف بسبب انتهاء المهلة.
      if (pollTimedOut) startPolling(reference);
    }
    setIsChecking(false);
  };

  const resetFlow = () => {
    stopPolling();
    setReference('');
    setServerMessage('');
    setPollTimedOut(false);
    setStep('choose');
  };

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      toast({ title: 'تم نسخ الرقم المرجعي' });
    } catch {
      toast({ variant: 'destructive', title: 'تعذّر النسخ', description: reference });
    }
  };

  if (isUserLoading) {
    return (
      <div className="flex justify-center items-center h-[70vh]">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] gap-6 text-center px-4">
        <div className="p-6 bg-amber-50 dark:bg-amber-500/10 rounded-full">
          <ShieldCheck className="h-16 w-16 text-amber-500" />
        </div>
        <h2 className="text-2xl font-black">يجب تسجيل الدخول أولاً</h2>
        <p className="text-slate-500 font-bold">يرجى تسجيل الدخول لتتمكن من الاشتراك في الباقات.</p>
        <Button onClick={() => router.push('/login')} className="rounded-xl h-12 px-8 font-black">
          ذهاب لتسجيل الدخول
        </Button>
      </div>
    );
  }

  const hasAssistant = Boolean(userProfile?.hasAssistantPackage);
  const isPro = Boolean(userProfile?.isPro || userProfile?.plan === 'pro');
  const whatsappHref = `https://wa.me/${config.contactPhone}?text=${encodeURIComponent(
    `أهلاً، أريد الاشتراك في ${PAYMENT_PLANS[selectedPlan].name} (${PAYMENT_PLANS[selectedPlan].price} ج.م شهرياً) للـ UID: ${user.uid}`,
  )}`;

  return (
    <div className="flex flex-col gap-8 max-w-6xl mx-auto pb-24 px-4 animate-in fade-in duration-700">
      <div className="flex justify-between items-start gap-4">
        <PageHeader className="border-0 pb-0">
          <div className="flex items-center gap-3 text-emerald-600 mb-2">
            <div className="p-3 bg-emerald-500/10 rounded-2xl">
              <Zap className="h-6 w-6" />
            </div>
            <PageHeaderTitle className="text-3xl font-black">باقات الاشتراك</PageHeaderTitle>
          </div>
          <PageHeaderDescription>
            اختر الباقة المناسبة وادفع فوراً من محفظتك الإلكترونية — التفعيل تلقائي بعد تأكيد الدفع.
          </PageHeaderDescription>
        </PageHeader>
        <Button
          variant="outline"
          onClick={() => router.back()}
          className="rounded-xl border-primary/20 h-12 px-6 font-bold shrink-0"
        >
          <ArrowLeft className="ms-2 h-4 w-4" />
          رجوع
        </Button>
      </div>

      {step === 'choose' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {/* المجانية */}
            <Card className="border-0 shadow-xl rounded-[2.5rem] overflow-hidden bg-white dark:bg-slate-900 flex flex-col">
              <CardHeader className="p-8 pb-4">
                <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center text-slate-500 mb-4">
                  <Sparkles className="h-7 w-7" />
                </div>
                <CardTitle className="text-xl font-black">الباقة المجانية</CardTitle>
                <div className="flex items-end gap-2 mt-2">
                  <span className="text-4xl font-black">0</span>
                  <span className="font-bold text-slate-400 pb-1">ج.م / شهرياً</span>
                </div>
                {!hasAssistant && !isPro && (
                  <Badge variant="outline" className="w-fit mt-3 font-black rounded-lg">
                    باقتك الحالية
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="p-8 pt-2 flex flex-col flex-1">
                <ul className="space-y-3 flex-1">
                  {PLAN_FEATURES.free.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 font-bold text-slate-600 dark:text-slate-300">
                      <CheckCircle2 className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button variant="outline" disabled className="w-full h-12 rounded-xl font-black mt-8">
                  متاحة تلقائياً
                </Button>
              </CardContent>
            </Card>

            {/* الاحترافية */}
            <Card
              className={cn(
                'border-2 shadow-2xl rounded-[2.5rem] overflow-hidden bg-white dark:bg-slate-900 flex flex-col relative transition-all',
                selectedPlan === 'pro' ? 'border-primary ring-4 ring-primary/10' : 'border-transparent',
              )}
            >
              <Badge className="absolute top-5 left-5 bg-yellow-400 text-slate-900 font-black px-3 py-1 rounded-lg">
                الأكثر اختياراً
              </Badge>
              <CardHeader className="p-8 pb-4 bg-primary/5">
                <div className="w-14 h-14 bg-primary rounded-2xl flex items-center justify-center text-white shadow-xl shadow-primary/20 mb-4">
                  <Crown className="h-7 w-7" />
                </div>
                <CardTitle className="text-xl font-black text-primary">الباقة الاحترافية</CardTitle>
                <div className="flex items-end gap-2 mt-2">
                  <span className="text-4xl font-black">{PAYMENT_PLANS.pro.price}</span>
                  <span className="font-bold text-slate-400 pb-1">ج.م / شهرياً</span>
                </div>
                {isPro && (
                  <Badge className="w-fit mt-3 bg-emerald-500 font-black rounded-lg">اشتراكك الحالي</Badge>
                )}
              </CardHeader>
              <CardContent className="p-8 pt-4 flex flex-col flex-1">
                <ul className="space-y-3 flex-1">
                  {PLAN_FEATURES.pro.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 font-bold text-slate-700 dark:text-slate-200">
                      <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={() => {
                    setSelectedPlan('pro');
                    setStep('pay');
                  }}
                  className="w-full h-14 rounded-2xl font-black text-lg mt-8 shadow-lg shadow-primary/20"
                >
                  اشترك الآن
                </Button>
              </CardContent>
            </Card>

            {/* المساعد */}
            <Card
              className={cn(
                'border-2 shadow-2xl rounded-[2.5rem] overflow-hidden bg-white dark:bg-slate-900 flex flex-col transition-all',
                selectedPlan === 'assistant' ? 'border-emerald-500 ring-4 ring-emerald-500/10' : 'border-transparent',
              )}
            >
              <CardHeader className="p-8 pb-4 bg-emerald-500/5">
                <div className="w-14 h-14 bg-emerald-500 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-emerald-500/20 mb-4">
                  <UserCheck className="h-7 w-7" />
                </div>
                <CardTitle className="text-xl font-black text-emerald-700 dark:text-emerald-400">
                  باقة المساعد الشخصي
                </CardTitle>
                <div className="flex items-end gap-2 mt-2">
                  <span className="text-4xl font-black">{PAYMENT_PLANS.assistant.price}</span>
                  <span className="font-bold text-slate-400 pb-1">ج.م / شهرياً</span>
                </div>
                {hasAssistant && (
                  <Badge className="w-fit mt-3 bg-emerald-500 font-black rounded-lg">اشتراكك الحالي</Badge>
                )}
              </CardHeader>
              <CardContent className="p-8 pt-4 flex flex-col flex-1">
                <ul className="space-y-3 flex-1">
                  {PLAN_FEATURES.assistant.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 font-bold text-slate-700 dark:text-slate-200">
                      <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={() => {
                    setSelectedPlan('assistant');
                    setStep('pay');
                  }}
                  className="w-full h-14 rounded-2xl font-black text-lg mt-8 bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/20"
                >
                  اطلب مساعدك الآن
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="p-6 bg-primary/5 rounded-[2.5rem] border border-dashed border-primary/20 text-center space-y-3">
            <p className="font-bold text-slate-600 dark:text-slate-300 leading-relaxed">
              تفضّل الاشتراك يدوياً؟ تواصل مع فريق الدعم عبر واتساب وسنكمل معك خطوة بخطوة.
            </p>
            <Button asChild variant="outline" className="h-12 px-8 rounded-xl font-black gap-2">
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-5 w-5 text-emerald-600" />
                الاشتراك عبر واتساب
              </a>
            </Button>
          </div>
        </>
      )}

      {step === 'pay' && (
        <Card className="border-0 shadow-2xl rounded-[3rem] overflow-hidden bg-white dark:bg-slate-900 max-w-2xl mx-auto w-full">
          <CardHeader className="bg-primary/5 border-b p-8">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 bg-primary rounded-[1.5rem] flex items-center justify-center text-white shadow-xl shadow-primary/20">
                <Wallet className="h-8 w-8" />
              </div>
              <div>
                <CardTitle className="text-2xl font-black">الدفع بالمحفظة الإلكترونية</CardTitle>
                <p className="font-bold text-slate-500 mt-1">
                  {PAYMENT_PLANS[selectedPlan].name} —{' '}
                  <span className="text-primary font-black">{PAYMENT_PLANS[selectedPlan].price} ج.م شهرياً</span>
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-8 space-y-8">
            <div className="space-y-3">
              <Label className="font-black text-base">اختر المحفظة</Label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {WALLET_METHOD_LIST.map((wallet) => (
                  <button
                    key={wallet.id}
                    type="button"
                    onClick={() => setMethod(wallet.id)}
                    className={cn(
                      'rounded-2xl border-2 p-4 text-right transition-all font-black',
                      method === wallet.id
                        ? 'border-primary bg-primary/5 ring-4 ring-primary/10'
                        : 'border-slate-200 dark:border-slate-700 hover:border-primary/40',
                    )}
                  >
                    <Wallet className={cn('h-6 w-6 mb-2', method === wallet.id ? 'text-primary' : 'text-slate-400')} />
                    {wallet.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <Label htmlFor="wallet-number" className="font-black text-base">
                رقم المحفظة
              </Label>
              <div className="relative">
                <Phone className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-primary" />
                <Input
                  id="wallet-number"
                  inputMode="tel"
                  dir="ltr"
                  placeholder="01xxxxxxxxx"
                  value={number}
                  onChange={(e) => {
                    setNumber(e.target.value);
                    setNumberError('');
                  }}
                  className="h-14 rounded-2xl bg-muted/50 border-0 pr-12 text-left font-mono text-lg font-bold"
                />
              </div>
              {numberError ? (
                <p className="text-sm font-bold text-rose-500">{numberError}</p>
              ) : (
                <p className="text-sm font-bold text-slate-400">
                  سيصلك طلب تأكيد الدفع على هذا الرقم، وستؤكده بالرقم السري لمحفظتك.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={handleCreatePayment}
                disabled={isCreating}
                className="flex-1 h-14 rounded-2xl font-black text-lg gap-2 shadow-lg shadow-primary/20"
              >
                {isCreating ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />}
                {isCreating ? 'جاري إنشاء طلب الدفع…' : `ادفع ${PAYMENT_PLANS[selectedPlan].price} ج.م الآن`}
              </Button>
              <Button
                variant="outline"
                onClick={() => setStep('choose')}
                disabled={isCreating}
                className="h-14 rounded-2xl font-black px-8"
              >
                تغيير الباقة
              </Button>
            </div>

            <div className="text-center">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 font-bold text-emerald-600 hover:underline"
              >
                <MessageCircle className="h-4 w-4" />
                أو اشترك يدوياً عبر واتساب
              </a>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'waiting' && (
        <Card className="border-0 shadow-2xl rounded-[3rem] overflow-hidden bg-white dark:bg-slate-900 max-w-2xl mx-auto w-full">
          <CardContent className="p-8 space-y-8">
            <div className="text-center space-y-4">
              <div className="relative w-24 h-24 mx-auto">
                <div className="absolute inset-0 rounded-full bg-amber-500/10 animate-ping" />
                <div className="relative w-24 h-24 bg-amber-50 dark:bg-amber-500/10 rounded-full flex items-center justify-center">
                  <Loader2 className="h-12 w-12 text-amber-500 animate-spin" />
                </div>
              </div>
              <h2 className="text-2xl font-black">بانتظار تأكيد الدفع من محفظتك</h2>
              <p className="font-bold text-slate-500 leading-relaxed">
                أنشأنا طلب دفع بقيمة <span className="text-primary font-black">{amount} ج.م</span> لرقم{' '}
                <span dir="ltr" className="font-mono font-black">
                  {normalizeEgyptianMobile(number) || number}
                </span>{' '}
                عبر {WALLET_METHODS[method].name}. أكّد العملية الآن وسيتم تفعيل اشتراكك تلقائياً.
              </p>
            </div>

            {serverMessage && (
              <div className="p-5 bg-primary/5 border border-primary/10 rounded-3xl font-bold text-slate-700 dark:text-slate-200 leading-relaxed">
                {serverMessage}
              </div>
            )}

            <div className="p-6 bg-slate-50 dark:bg-slate-800/60 rounded-3xl space-y-4">
              <h3 className="font-black text-lg">خطوات التأكيد من {WALLET_METHODS[method].name}</h3>
              <ol className="space-y-3 font-bold text-slate-600 dark:text-slate-300 leading-relaxed list-decimal ps-5">
                <li>انتظر وصول طلب تأكيد الدفع على رقم محفظتك.</li>
                <li>
                  اطلب كود التأكيد{' '}
                  <code dir="ltr" className="font-mono font-black text-primary bg-primary/10 px-2 py-0.5 rounded-lg">
                    {WALLET_METHODS[method].confirmCode}
                  </code>{' '}
                  من نفس الخط.
                </li>
                <li>{WALLET_METHODS[method].confirmHint}</li>
                <li>ارجع إلى هذه الصفحة — نتحقق من الحالة تلقائياً كل 5 ثوانٍ.</li>
              </ol>
            </div>

            <div className="flex items-center justify-between gap-3 p-4 bg-muted/50 rounded-2xl">
              <div>
                <p className="text-xs font-bold text-slate-400">الرقم المرجعي للعملية</p>
                <code dir="ltr" className="font-mono font-black break-all">
                  {reference}
                </code>
              </div>
              <Button variant="outline" size="icon" onClick={copyReference} className="rounded-xl shrink-0" aria-label="نسخ الرقم المرجعي">
                <Copy className="h-4 w-4" />
              </Button>
            </div>

            {pollTimedOut && (
              <p className="text-center font-bold text-amber-600">
                مرّ وقت طويل دون تأكيد. إن أكّدت الدفع بالفعل اضغط «فحص الحالة الآن»، أو تواصل معنا عبر واتساب
                وأرسل الرقم المرجعي.
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={handleManualCheck}
                disabled={isChecking}
                className="flex-1 h-14 rounded-2xl font-black text-lg gap-2"
              >
                {isChecking ? <Loader2 className="h-5 w-5 animate-spin" /> : <BadgeCheck className="h-5 w-5" />}
                فحص الحالة الآن
              </Button>
              <Button asChild variant="outline" className="h-14 rounded-2xl font-black px-8 gap-2">
                <a
                  href={`https://wa.me/${config.contactPhone}?text=${encodeURIComponent(
                    `أهلاً، أنشأت طلب دفع لباقة ${PAYMENT_PLANS[selectedPlan].name} والرقم المرجعي: ${reference} — أحتاج مساعدة في التأكيد.`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle className="h-5 w-5 text-emerald-600" />
                  مساعدة واتساب
                </a>
              </Button>
            </div>

            <div className="text-center">
              <button type="button" onClick={resetFlow} className="font-bold text-slate-400 hover:text-rose-500 transition-colors">
                إلغاء والعودة لاختيار الباقة
              </button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'success' && (
        <Card className="border-0 shadow-2xl rounded-[3rem] overflow-hidden bg-white dark:bg-slate-900 max-w-2xl mx-auto w-full">
          <CardContent className="p-10 text-center space-y-6">
            <div className="w-28 h-28 mx-auto bg-emerald-50 dark:bg-emerald-500/10 rounded-full flex items-center justify-center animate-in zoom-in duration-500">
              <CheckCircle2 className="h-16 w-16 text-emerald-500" />
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-black text-emerald-600">تم تفعيل اشتراكك بنجاح</h2>
              <p className="font-bold text-slate-500 leading-relaxed">
                {serverMessage ||
                  `أهلاً بك في ${PAYMENT_PLANS[selectedPlan].name}. تم تأكيد دفع ${amount} ج.م وتفعيل باقتك على حسابك.`}
              </p>
            </div>
            <div className="inline-flex items-center gap-3 p-4 bg-muted/50 rounded-2xl">
              <span className="text-xs font-bold text-slate-400">الرقم المرجعي</span>
              <code dir="ltr" className="font-mono font-black break-all">
                {reference}
              </code>
              <Button variant="outline" size="icon" onClick={copyReference} className="rounded-xl" aria-label="نسخ الرقم المرجعي">
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button onClick={() => router.push('/')} className="h-14 rounded-2xl font-black text-lg px-10 shadow-lg shadow-primary/20">
                الذهاب إلى لوحة التحكم
              </Button>
              <Button variant="outline" onClick={resetFlow} className="h-14 rounded-2xl font-black px-8">
                عرض الباقات
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'rejected' && (
        <Card className="border-0 shadow-2xl rounded-[3rem] overflow-hidden bg-white dark:bg-slate-900 max-w-2xl mx-auto w-full">
          <CardContent className="p-10 text-center space-y-6">
            <div className="w-28 h-28 mx-auto bg-rose-50 dark:bg-rose-500/10 rounded-full flex items-center justify-center animate-in zoom-in duration-500">
              <XCircle className="h-16 w-16 text-rose-500" />
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-black text-rose-600">لم يكتمل الدفع</h2>
              <p className="font-bold text-slate-500 leading-relaxed">
                {serverMessage ||
                  'تم رفض عملية الدفع أو إلغاؤها من المحفظة، ولم يتم خصم أي مبلغ. تأكد من رصيد محفظتك وحاول مرة أخرى.'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button onClick={() => setStep('pay')} className="h-14 rounded-2xl font-black text-lg px-10 shadow-lg shadow-primary/20">
                المحاولة مرة أخرى
              </Button>
              <Button asChild variant="outline" className="h-14 rounded-2xl font-black px-8 gap-2">
                <a
                  href={`https://wa.me/${config.contactPhone}?text=${encodeURIComponent(
                    `أهلاً، فشل دفع اشتراك ${PAYMENT_PLANS[selectedPlan].name} والرقم المرجعي: ${reference} — أحتاج مساعدة.`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle className="h-5 w-5 text-emerald-600" />
                  مساعدة واتساب
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
