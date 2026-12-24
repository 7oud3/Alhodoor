'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Loader2,
  MessageCircle,
  Minus,
  Phone,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wallet,
  XCircle,
  Zap,
  type LucideIcon,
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
  payWithPlatformWallet,
  paymentStatus,
  normalizeEgyptianMobile,
  whatsAppHref,
  workerErrorMessage,
  ADDON_CATALOG,
  PAYMENT_PLANS,
  PLAN_CATALOG,
  PLAN_COMPARISON,
  WALLET_METHOD_LIST,
  WALLET_METHODS,
  type PaymentPlan,
  type PlanId,
  type WalletMethod,
} from '@/lib/worker';

type Step = 'choose' | 'pay' | 'waiting' | 'success' | 'rejected';

const POLL_INTERVAL_MS = 5000;
/** أقصى مدة انتظار تلقائي قبل إيقاف الـ polling وترك زر فحص يدوي (10 دقائق). */
const POLL_TIMEOUT_MS = 10 * 60 * 1000;

const PLAN_ICONS: Record<PlanId, LucideIcon> = {
  free: Sparkles,
  assistant: UserCheck,
  links_monthly: Link2,
  links_yearly: Link2,
};

interface UserProfile {
  phone?: string;
  /** الحقول التي يكتبها الـ Worker بعد تأكيد الدفع بالمحفظة. */
  subscriptionPlan?: string;
  subscriptionStatus?: string;
  hasAssistantPackage?: boolean;
  assistantExpiresAt?: unknown;
  shortLinksPlan?: string;
  shortLinksStatus?: string;
  shortLinksExpiresAt?: unknown;
  walletBalance?: number;
  /** حقول قديمة محتملة قبل توحيد أسماء الاشتراك. */
  isFree?: boolean;
  plan?: string;
}

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (typeof value === 'object') {
    const maybe = value as { toDate?: unknown; seconds?: unknown };
    if (typeof maybe.toDate === 'function') {
      const date = (maybe.toDate as () => Date).call(value);
      return Number.isNaN(date.getTime()) ? null : date;
    }
    if (typeof maybe.seconds === 'number') return new Date(maybe.seconds * 1000);
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

/**
 * الباقة الحالية الفعلية من مستند المستخدم.
 * الـ Worker يكتب subscriptionPlan + assistantExpiresAt عند التفعيل،
 * فلا نعتمد على isFree/plan وحدهما، والاشتراك المنتهي يُعامل كمجاني.
 */
function currentPlanOf(profile: UserProfile | null | undefined): {
  plan: PlanId;
  expiresAt: Date | null;
  expiredPlan: PaymentPlan | null;
} {
  const expiresAt = toDate(profile?.assistantExpiresAt);
  const declared: PaymentPlan | null =
    profile?.subscriptionPlan === 'assistant' || profile?.hasAssistantPackage
      ? 'assistant'
      : null;
  if (!declared) return { plan: 'free', expiresAt, expiredPlan: null };
  if (profile?.subscriptionStatus && profile.subscriptionStatus !== 'active') {
    return { plan: 'free', expiresAt, expiredPlan: declared };
  }
  if (expiresAt && expiresAt.getTime() <= Date.now()) {
    return { plan: 'free', expiresAt, expiredPlan: declared };
  }
  return { plan: declared, expiresAt, expiredPlan: null };
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('ar-EG-u-nu-latn', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function remainingLabel(expiresAt: Date): { days: number; label: string } {
  const days = Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / 86_400_000));
  const months = Math.floor(days / 30);
  const rest = days % 30;
  const label = months > 0
    ? `${months} ${months === 1 ? 'شهر' : 'أشهر'}${rest ? ` و${rest} ${rest === 1 ? 'يوم' : 'أيام'}` : ''} (${days} يوماً)`
    : `${days} ${days === 1 ? 'يوم' : 'أيام'}`;
  return { days, label };
}

function ComparisonCell({ value }: { value: boolean | string }) {
  if (value === true) {
    return (
      <span className="inline-flex items-center justify-center" aria-label="متاحة">
        <Check className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
      </span>
    );
  }
  if (value === false) {
    return (
      <span
        className="inline-flex items-center justify-center text-muted-foreground/60"
        aria-label="غير متاحة"
      >
        <Minus className="h-5 w-5" />
      </span>
    );
  }
  return <span className="font-bold">{value}</span>;
}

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
  const { data: userProfile } = useDoc<UserProfile>(userRef);

  const [step, setStep] = useState<Step>('choose');
  const [selectedPlan, setSelectedPlan] = useState<PaymentPlan>('assistant');
  const [method, setMethod] = useState<WalletMethod>('vf_cash');
  const [number, setNumber] = useState('');
  const [numberError, setNumberError] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState(0);
  const [serverMessage, setServerMessage] = useState('');
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const [isWalletPaying, setIsWalletPaying] = useState(false);
  const [pendingWithdrawals, setPendingWithdrawals] = useState(0);
  const walletKeyRef = useRef('');

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollStartedAtRef = useRef(0);
  const creatingRef = useRef(false);

  // تعبئة رقم المحفظة مسبقاً من رقم الهاتف المسجل في الحساب إن كان مصرياً صالحاً.
  useEffect(() => {
    if (!number && userProfile?.phone) {
      const normalized = normalizeEgyptianMobile(String(userProfile.phone));
      if (normalized) setNumber(normalized);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile?.phone]);

  // طلبات السحب المعلّقة محجوزة من الرصيد، فالمتاح للشراء أقل من الرصيد الكلي.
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
            title: 'تم تأكيد الدفع بنجاح',
            description: 'يُفعَّل اشتراكك على حسابك تلقائياً خلال لحظات.',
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
    if (!user || creatingRef.current) return;
    const normalized = normalizeEgyptianMobile(number);
    if (!normalized) {
      setNumberError('أدخل رقم محفظة مصري صحيح مكوّناً من 11 رقماً يبدأ بـ 01.');
      return;
    }
    setNumberError('');
    creatingRef.current = true;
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
      void checkStatus(result.reference);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'تعذّر إنشاء طلب الدفع',
        description: workerErrorMessage(error),
      });
    } finally {
      creatingRef.current = false;
      setIsCreating(false);
    }
  };

  const handleWalletPayment = async () => {
    if (!user || isWalletPaying) return;
    setIsWalletPaying(true);
    try {
      if (!walletKeyRef.current) walletKeyRef.current = crypto.randomUUID();
      const result = await payWithPlatformWallet({
        uid: user.uid,
        plan: selectedPlan,
        idToken: await user.getIdToken(),
        idempotencyKey: walletKeyRef.current,
      });
      walletKeyRef.current = '';
      setReference(result.reference);
      setAmount(result.amount);
      setServerMessage(result.message);
      setStep('success');
      toast({ title: 'تم الشراء من رصيد محفظتك ✅', description: result.message });
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'تعذّر الدفع من رصيد المحفظة',
        description: workerErrorMessage(error),
      });
    } finally {
      setIsWalletPaying(false);
    }
  };

  const handleManualCheck = async () => {
    if (!reference || isChecking) return;
    setIsChecking(true);
    const finished = await checkStatus(reference);
    if (!finished) {
      toast({
        title: 'الدفع ما زال قيد التأكيد',
        description: 'أكّد العملية من محفظتك ثم اضغط فحص الحالة مرة أخرى.',
      });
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
      <div
        className="flex min-h-[60vh] items-center justify-center"
        role="status"
        aria-label="جاري التحميل"
      >
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 px-4 text-center">
        <div className="rounded-full bg-amber-50 p-6 dark:bg-amber-500/10">
          <ShieldCheck className="h-16 w-16 text-amber-500" />
        </div>
        <h2 className="text-2xl font-black">يجب تسجيل الدخول أولاً</h2>
        <p className="font-bold text-muted-foreground">
          سجّل دخولك لعرض باقتك الحالية والاشتراك أو التجديد.
        </p>
        <Button onClick={() => router.push('/login')} className="h-12 rounded-xl px-8 font-black">
          ذهاب لتسجيل الدخول
        </Button>
      </div>
    );
  }

  const { plan: currentPlan, expiresAt, expiredPlan } = currentPlanOf(userProfile);
  const selected = PAYMENT_PLANS[selectedPlan];
  const selectedDays = ADDON_CATALOG.find((a) => a.id === selectedPlan)?.days ?? 30;
  const selectedDuration = selectedDays === 365 ? 'سنة كاملة' : '30 يوماً';
  const isRenewal = currentPlan === selectedPlan;
  const isSwitch = currentPlan !== 'free' && !isRenewal;
  const walletBalance = typeof userProfile?.walletBalance === 'number' && Number.isFinite(userProfile.walletBalance) ? userProfile.walletBalance : 0;
  const availableWalletBalance = Math.max(walletBalance - pendingWithdrawals, 0);
  const canPayFromWallet = availableWalletBalance >= selected.price;
  const manualSubscribeHref = whatsAppHref(
    config.contactPhone,
    `أهلاً، أريد الاشتراك في ${selected.name} (${selected.price} ج.م لمدة ${selectedDuration}) في منصة الحضور.`,
  );
  const waitingHelpHref = whatsAppHref(
    config.contactPhone,
    `أهلاً، أنشأت طلب دفع لباقة ${selected.name} والرقم المرجعي: ${reference} — أحتاج مساعدة في التأكيد.`,
  );
  const rejectedHelpHref = whatsAppHref(
    config.contactPhone,
    `أهلاً، فشل دفع اشتراك ${selected.name} والرقم المرجعي: ${reference} — أحتاج مساعدة.`,
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl animate-in flex-col gap-8 fade-in duration-700">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader className="min-w-0 border-0 pb-0">
          <div className="mb-2 flex items-center gap-3 text-emerald-600 dark:text-emerald-400">
            <div className="rounded-2xl bg-emerald-500/10 p-3">
              <Zap className="h-6 w-6" />
            </div>
            <PageHeaderTitle className="text-3xl font-black">باقات الاشتراك</PageHeaderTitle>
          </div>
          <PageHeaderDescription>
            باقتان واضحتان: المجانية فيها تحكم كامل وكل مميزات المنصة، والمدفوعة بـ100 ج.م
            تضيف مساعداً بشرياً يدير معاك لمدة 30 يوماً — والدفع من محفظتك الإلكترونية
            والتفعيل تلقائي بعد التأكيد.
          </PageHeaderDescription>
        </PageHeader>
        <Button
          variant="outline"
          onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}
          className="h-12 shrink-0 rounded-xl border-primary/20 px-6 font-bold"
        >
          <ArrowLeft className="ms-2 h-4 w-4" />
          رجوع
        </Button>
      </div>

      {expiredPlan && step === 'choose' && (
        <div
          role="alert"
          className="rounded-3xl border border-amber-500/30 bg-amber-50 p-5 font-bold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"
        >
          انتهى اشتراكك في {PAYMENT_PLANS[expiredPlan].name}
          {expiresAt ? ` بتاريخ ${formatDate(expiresAt)}` : ''}، وحسابك الآن على الباقة المجانية.
          جدّد من الأسفل لو عايز المساعد البشري يكمل معاك، ومميزات المنصة كلها لسه متاحة مجاناً.
        </div>
      )}

      {step === 'choose' && (
        <>
          <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
            {PLAN_CATALOG.map((plan) => {
              const Icon = PLAN_ICONS[plan.id];
              const isCurrent = currentPlan === plan.id;
              const isFree = plan.id === 'free';
              const isAssistant = plan.id === 'assistant';
              return (
                <Card
                  key={plan.id}
                  className={cn(
                    'relative flex flex-col overflow-hidden rounded-[2rem] bg-card text-card-foreground shadow-xl sm:rounded-[2.5rem]',
                    isFree && 'border-2 border-primary shadow-2xl ring-4 ring-primary/10',
                    isAssistant && 'border-2 border-emerald-500/60 shadow-2xl',
                    plan.id === 'free' && 'border border-border',
                  )}
                >
                  {isFree && (
                    <Badge className="absolute left-5 top-5 rounded-lg bg-yellow-400 px-3 py-1 font-black text-slate-900">
                      الأكثر اختياراً
                    </Badge>
                  )}
                  <CardHeader
                    className={cn(
                      'p-6 pb-4 sm:p-8',
                      isFree && 'bg-primary/5',
                      isAssistant && 'bg-emerald-500/5',
                    )}
                  >
                    <div
                      className={cn(
                        'mb-4 flex h-14 w-14 items-center justify-center rounded-2xl',
                        plan.id === 'free' && 'bg-muted text-muted-foreground',
                        isFree && 'bg-primary text-primary-foreground shadow-xl shadow-primary/20',
                        isAssistant && 'bg-emerald-500 text-white shadow-xl shadow-emerald-500/20',
                      )}
                    >
                      <Icon className="h-7 w-7" />
                    </div>
                    <CardTitle
                      className={cn(
                        'text-xl font-black',
                        isFree && 'text-primary',
                        isAssistant && 'text-emerald-700 dark:text-emerald-400',
                      )}
                    >
                      {plan.name}
                    </CardTitle>
                    <p className="font-semibold text-muted-foreground">{plan.tagline}</p>
                    <div className="mt-2 flex items-end gap-2">
                      <span className="text-4xl font-black tabular-nums">{plan.price}</span>
                      <span className="pb-1 font-bold text-muted-foreground">
                        {plan.id === 'free' ? 'ج.م / دائماً' : 'ج.م / 30 يوماً'}
                      </span>
                    </div>
                    {isCurrent && (
                      <Badge className="mt-3 w-fit rounded-lg bg-emerald-500 font-black text-white">
                        باقتك الحالية
                        {expiresAt && plan.id !== 'free' ? ` — حتى ${formatDate(expiresAt)}` : ''}
                      </Badge>
                    )}
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col p-6 pt-2 sm:p-8 sm:pt-4">
                    <ul className="flex-1 space-y-3">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-3 font-bold">
                          <CheckCircle2
                            className={cn(
                              'mt-0.5 h-5 w-5 shrink-0',
                              plan.id === 'free' && 'text-muted-foreground',
                              isFree && 'text-primary',
                              isAssistant && 'text-emerald-500',
                            )}
                          />
                          {feature}
                        </li>
                      ))}
                    </ul>
                    {plan.id === 'free' ? (
                      <Button
                        variant="outline"
                        disabled
                        className="mt-8 h-12 w-full rounded-xl font-black"
                      >
                        {isCurrent ? 'أنت على هذه الباقة' : 'تعود إليها عند انتهاء اشتراكك'}
                      </Button>
                    ) : (
                      <Button
                        onClick={() => {
                          setSelectedPlan(plan.id);
                          setStep('pay');
                        }}
                        className={cn(
                          'mt-8 h-14 w-full rounded-2xl text-lg font-black',
                          isFree && 'shadow-lg shadow-primary/20',
                          isAssistant &&
                            'bg-emerald-600 shadow-lg shadow-emerald-600/20 hover:bg-emerald-700',
                        )}
                      >
                        {isCurrent
                          ? 'جدّد 30 يوماً إضافية'
                          : isAssistant
                            ? 'اطلب مساعدك الآن'
                            : 'اشترك الآن'}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <section aria-labelledby="plans-compare-title" className="space-y-4">
            <div className="space-y-1">
              <h2 id="plans-compare-title" className="text-2xl font-black">
                مقارنة الباقات
              </h2>
              <p className="font-semibold text-muted-foreground">
                الفرق الأساسي: المجانية فيها كل المميزات والتحكم الكامل، والمدفوعة تضيف مساعداً
                بشرياً يدير معاك.
              </p>
            </div>
            <div className="overflow-x-auto rounded-[2rem] border border-border bg-card text-card-foreground shadow-xl">
              <table className="w-full min-w-[620px] border-collapse text-center">
                <caption className="sr-only">
                  مقارنة مزايا الباقة المجانية وباقة المساعد البشري
                </caption>
                <thead>
                  <tr className="border-b border-border bg-muted/60">
                    <th
                      scope="col"
                      className="sticky right-0 bg-muted px-5 py-4 text-right font-black"
                    >
                      الميزة
                    </th>
                    {PLAN_CATALOG.map((plan) => (
                      <th key={plan.id} scope="col" className="px-4 py-4 font-black">
                        {plan.name}
                        <span className="block text-sm font-bold text-muted-foreground">
                          {plan.price === 0 ? 'مجاناً' : `${plan.price} ج.م / 30 يوماً`}
                        </span>
                        {currentPlan === plan.id && (
                          <Badge className="mt-1 rounded-lg bg-emerald-500 font-black text-white">
                            الحالية
                          </Badge>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PLAN_COMPARISON.map((row, index) => (
                    <tr
                      key={row.label}
                      className={cn(
                        'border-b border-border/60 last:border-0',
                        index % 2 === 1 && 'bg-muted/30',
                      )}
                    >
                      <th
                        scope="row"
                        className="sticky right-0 bg-card px-5 py-3.5 text-right font-bold"
                      >
                        {row.label}
                      </th>
                      <td className="px-4 py-3.5">
                        <ComparisonCell value={row.free} />
                      </td>
                      <td className="px-4 py-3.5">
                        <ComparisonCell value={row.assistant} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm font-semibold leading-relaxed text-muted-foreground">
              الدفع متاح بفودافون كاش وأورانج كاش واتصالات كاش. عند التجديد
              تُضاف 30 يوماً إلى تاريخ انتهاء اشتراكك الحالي، والمجانية تفضل شغالة بكل مميزاتها حتى لو ما جددتش المساعد.
            </p>
          </section>


          <section aria-labelledby="addons-title" className="space-y-4">
            <div className="space-y-1">
              <h2 id="addons-title" className="text-2xl font-black">باقات إضافية اختيارية</h2>
              <p className="font-semibold text-muted-foreground">
                اختصار روابط أولياء الأمور تلقائياً، مع معاينة احترافية يظهر فيها اسم الطالب وصورتك عند مشاركة الرابط.
              </p>
            </div>
            {(() => {
              const exp = toDate(userProfile?.shortLinksExpiresAt);
              const active = Boolean(exp && exp.getTime() > Date.now() && userProfile?.shortLinksStatus !== 'inactive');
              if (!active || !exp) return null;
              const planName = ADDON_CATALOG.find((a) => a.id === userProfile?.shortLinksPlan)?.name || 'اختصار الروابط';
              return (
                <div className="rounded-3xl border-2 border-emerald-500/40 bg-emerald-500/5 p-5 font-bold leading-relaxed">
                  <p className="flex items-center gap-2 text-lg font-black"><CheckCircle2 className="h-6 w-6 text-emerald-600" /> أنت مشترك في باقة {planName}</p>
                  <p className="mt-1 text-muted-foreground">الباقي على انتهاء الباقة: <span className="font-black text-emerald-600">{remainingLabel(exp).label}</span> — تنتهي في {formatDate(exp)}، وروابط أولياء الأمور بتتختصر تلقائياً عند نسخها.</p>
                </div>
              );
            })()}
            <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
              {ADDON_CATALOG.map((addon) => {
                const addonExpiry = toDate(userProfile?.shortLinksExpiresAt);
                const addonActive = Boolean(addonExpiry && addonExpiry.getTime() > Date.now() && userProfile?.shortLinksStatus !== 'inactive' && (!userProfile?.shortLinksPlan || userProfile.shortLinksPlan === addon.id));
                return (
                  <Card key={addon.id} className="relative flex flex-col overflow-hidden rounded-[2rem] border-2 border-primary/30 bg-gradient-to-b from-primary/5 to-card shadow-xl sm:rounded-[2.5rem]">
                    {addon.id === 'links_yearly' && (
                      <Badge className="absolute left-5 top-5 rounded-lg bg-yellow-400 px-3 py-1 font-black text-slate-900">الأوفر</Badge>
                    )}
                    <CardHeader className="p-6 pb-4 sm:p-8">
                      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-xl shadow-primary/20">
                        <Link2 className="h-7 w-7" />
                      </div>
                      <CardTitle className="text-xl font-black text-primary">{addon.name}</CardTitle>
                      <p className="font-semibold text-muted-foreground">{addon.tagline}</p>
                      <div className="mt-2 flex items-end gap-2">
                        <span className="text-4xl font-black tabular-nums">{addon.price}</span>
                        <span className="pb-1 font-bold text-muted-foreground">ج.م / {addon.days === 365 ? 'سنة' : '30 يوماً'}</span>
                      </div>
                      {addonActive && addonExpiry && (
                        <Badge className="mt-3 w-fit rounded-lg bg-emerald-500 font-black text-white">
                          باقتك الحالية — باقي {remainingLabel(addonExpiry).label} حتى {formatDate(addonExpiry)}
                        </Badge>
                      )}
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col p-6 pt-2 sm:p-8 sm:pt-4">
                      <ul className="flex-1 space-y-3">
                        {addon.features.map((feature) => (
                          <li key={feature} className="flex items-start gap-3 font-bold">
                            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                            {feature}
                          </li>
                        ))}
                      </ul>
                      <Button
                        onClick={() => { setSelectedPlan(addon.id); setStep('pay'); }}
                        className="mt-8 h-14 w-full rounded-2xl text-lg font-black shadow-lg shadow-primary/20"
                      >
                        {addonActive ? 'جدّد الباقة الإضافية' : 'اشترِ الباقة الإضافية'}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>

          {manualSubscribeHref && (
            <div className="space-y-3 rounded-[2rem] border border-dashed border-primary/20 bg-primary/5 p-6 text-center">
              <p className="font-bold leading-relaxed text-muted-foreground">
                تفضّل الاشتراك يدوياً؟ تواصل مع فريق الدعم عبر واتساب وسنكمل معك خطوة بخطوة.
              </p>
              <Button asChild variant="outline" className="h-12 gap-2 rounded-xl px-8 font-black">
                <a href={manualSubscribeHref} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-5 w-5 text-emerald-600" />
                  الاشتراك عبر واتساب
                </a>
              </Button>
            </div>
          )}
        </>
      )}

      {step === 'pay' && (
        <Card className="mx-auto w-full max-w-2xl overflow-hidden rounded-[2rem] border-0 bg-card text-card-foreground shadow-2xl sm:rounded-[3rem]">
          <CardHeader className="border-b border-border bg-primary/5 p-6 sm:p-8">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[1.5rem] bg-primary text-primary-foreground shadow-xl shadow-primary/20">
                <Wallet className="h-8 w-8" />
              </div>
              <div className="min-w-0">
                <CardTitle className="text-2xl font-black">الدفع بالمحفظة الإلكترونية</CardTitle>
                <p className="mt-1 font-bold text-muted-foreground">
                  {selected.name} —{' '}
                  <span className="font-black text-primary">
                    {selected.price} ج.م لمدة {selectedDuration}
                  </span>{' '}
                  بالمحفظة الإلكترونية
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-8 p-6 sm:p-8">
            {(isRenewal || isSwitch) && (
              <div className="rounded-3xl border border-primary/20 bg-primary/5 p-5 font-bold leading-relaxed">
                {isRenewal
                  ? `تجديد: ستُضاف مدة الباقة (${selectedDuration}) إلى اشتراكك الحالي${expiresAt ? ` الذي ينتهي في ${formatDate(expiresAt)}` : ''}.`
                  : `تبديل باقة: سيبدأ العمل بـ${selected.name} فور تأكيد الدفع، وتُضاف مدة الباقة (${selectedDuration}) إلى تاريخ انتهاء اشتراكك الحالي${expiresAt ? ` (${formatDate(expiresAt)})` : ''}.`}
              </div>
            )}

            <div className="rounded-3xl border-2 border-emerald-500/40 bg-emerald-500/5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-lg font-black">
                    <Wallet className="h-6 w-6 text-emerald-600" />
                    ادفع من رصيد محفظتك على المنصة
                  </p>
                  <p className="mt-1 font-bold text-muted-foreground">
                    رصيدك المتاح: <span className="font-black text-emerald-600">{availableWalletBalance} ج.م</span>
                    {pendingWithdrawals > 0 ? ` (من أصل ${walletBalance} ج.م، و${pendingWithdrawals} ج.م في طلبات سحب قيد المراجعة)` : ''}
                  </p>
                  {!canPayFromWallet && (
                    <p className="mt-1 font-bold text-muted-foreground">
                      الرصيد مش كافي لشراء الباقة ({selected.price} ج.م)، ادفع بالمحفظة الإلكترونية تحت.
                    </p>
                  )}
                </div>
                <Button
                  type="button"
                  onClick={handleWalletPayment}
                  disabled={!canPayFromWallet || isWalletPaying || isCreating}
                  className="h-14 gap-2 rounded-2xl bg-emerald-600 px-6 text-lg font-black shadow-lg shadow-emerald-600/20 hover:bg-emerald-700"
                >
                  {isWalletPaying ? <Loader2 className="h-5 w-5 animate-spin" /> : <Wallet className="h-5 w-5" />}
                  {isWalletPaying ? 'جاري الخصم والتفعيل…' : `اشتري بـ${selected.price} ج.م من رصيدي`}
                </Button>
              </div>
            </div>

            <p className="text-center font-black text-muted-foreground">أو ادفع بالمحفظة الإلكترونية:</p>

            <fieldset className="space-y-3">
              <legend className="mb-3 text-base font-black">اختر المحفظة</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {WALLET_METHOD_LIST.map((wallet) => (
                  <button
                    key={wallet.id}
                    type="button"
                    aria-pressed={method === wallet.id}
                    onClick={() => setMethod(wallet.id)}
                    className={cn(
                      'rounded-2xl border-2 p-4 text-right font-black transition-all',
                      method === wallet.id
                        ? 'border-primary bg-primary/5 ring-4 ring-primary/10'
                        : 'border-border hover:border-primary/40',
                    )}
                  >
                    <Wallet
                      className={cn(
                        'mb-2 h-6 w-6',
                        method === wallet.id ? 'text-primary' : 'text-muted-foreground',
                      )}
                    />
                    {wallet.name}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="space-y-3">
              <Label htmlFor="wallet-number" className="text-base font-black">
                رقم المحفظة
              </Label>
              <div className="relative">
                <Phone className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
                <Input
                  id="wallet-number"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  dir="ltr"
                  maxLength={14}
                  placeholder="01xxxxxxxxx"
                  value={number}
                  aria-invalid={Boolean(numberError)}
                  aria-describedby={numberError ? 'wallet-number-error' : 'wallet-number-hint'}
                  onChange={(e) => {
                    setNumber(e.target.value);
                    setNumberError('');
                  }}
                  className="h-14 rounded-2xl border-0 bg-muted/60 pr-12 text-left font-mono text-lg font-bold"
                />
              </div>
              {numberError ? (
                <p id="wallet-number-error" role="alert" className="text-sm font-bold text-rose-500">
                  {numberError}
                </p>
              ) : (
                <p id="wallet-number-hint" className="text-sm font-bold text-muted-foreground">
                  سيصلك طلب تأكيد الدفع على هذا الرقم، وستؤكده بالرقم السري لمحفظتك. لا تشارك
                  الرقم السري مع أي شخص.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                onClick={handleCreatePayment}
                disabled={isCreating}
                className="h-14 flex-1 gap-2 rounded-2xl text-lg font-black shadow-lg shadow-primary/20"
              >
                {isCreating ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-5 w-5" />
                )}
                {isCreating ? 'جاري إنشاء طلب الدفع…' : `ادفع ${selected.price} ج.م الآن`}
              </Button>
              <Button
                variant="outline"
                onClick={() => setStep('choose')}
                disabled={isCreating}
                className="h-14 rounded-2xl px-8 font-black"
              >
                تغيير الباقة
              </Button>
            </div>

            {manualSubscribeHref && (
              <div className="text-center">
                <a
                  href={manualSubscribeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 font-bold text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  <MessageCircle className="h-4 w-4" />
                  أو اشترك يدوياً عبر واتساب
                </a>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {step === 'waiting' && (
        <Card className="mx-auto w-full max-w-2xl overflow-hidden rounded-[2rem] border-0 bg-card text-card-foreground shadow-2xl sm:rounded-[3rem]">
          <CardContent className="space-y-8 p-6 sm:p-8">
            <div className="space-y-4 text-center">
              <div className="relative mx-auto h-24 w-24">
                <div className="absolute inset-0 animate-ping rounded-full bg-amber-500/10" />
                <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-500/10">
                  <Loader2 className="h-12 w-12 animate-spin text-amber-500" />
                </div>
              </div>
              <h2 className="text-2xl font-black">بانتظار تأكيد الدفع من محفظتك</h2>
              <p className="font-bold leading-relaxed text-muted-foreground">
                أنشأنا طلب دفع بقيمة <span className="font-black text-primary">{amount} ج.م</span>{' '}
                لرقم{' '}
                <span dir="ltr" className="font-mono font-black">
                  {normalizeEgyptianMobile(number) || number}
                </span>{' '}
                عبر {WALLET_METHODS[method].name}. أكّد العملية الآن وسيُفعَّل اشتراكك
                تلقائياً.
              </p>
            </div>

            {serverMessage && (
              <div className="rounded-3xl border border-primary/10 bg-primary/5 p-5 font-bold leading-relaxed">
                {serverMessage}
              </div>
            )}

            <div className="space-y-4 rounded-3xl bg-muted/60 p-6">
              <h3 className="text-lg font-black">خطوات التأكيد من {WALLET_METHODS[method].name}</h3>
              <ol className="list-decimal space-y-3 ps-5 font-bold leading-relaxed text-muted-foreground">
                <li>انتظر وصول طلب تأكيد الدفع على رقم محفظتك.</li>
                <li>
                  اطلب كود التأكيد{' '}
                  <code
                    dir="ltr"
                    className="rounded-lg bg-primary/10 px-2 py-0.5 font-mono font-black text-primary"
                  >
                    {WALLET_METHODS[method].confirmCode}
                  </code>{' '}
                  من نفس الخط.
                </li>
                <li>{WALLET_METHODS[method].confirmHint}</li>
                <li>ارجع إلى هذه الصفحة — نتحقق من الحالة تلقائياً كل 5 ثوانٍ.</li>
              </ol>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted/60 p-4">
              <div className="min-w-0">
                <p className="text-xs font-bold text-muted-foreground">الرقم المرجعي للعملية</p>
                <code dir="ltr" className="break-all font-mono font-black">
                  {reference}
                </code>
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={copyReference}
                className="shrink-0 rounded-xl"
                aria-label="نسخ الرقم المرجعي"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>

            {pollTimedOut && (
              <p role="alert" className="text-center font-bold text-amber-600 dark:text-amber-400">
                مرّ وقت طويل دون تأكيد. إن أكّدت الدفع بالفعل اضغط «فحص الحالة الآن» ولا تدفع مرة
                أخرى، أو تواصل معنا عبر واتساب وأرسل الرقم المرجعي.
              </p>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                onClick={handleManualCheck}
                disabled={isChecking}
                className="h-14 flex-1 gap-2 rounded-2xl text-lg font-black"
              >
                {isChecking ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <BadgeCheck className="h-5 w-5" />
                )}
                فحص الحالة الآن
              </Button>
              {waitingHelpHref && (
                <Button asChild variant="outline" className="h-14 gap-2 rounded-2xl px-8 font-black">
                  <a href={waitingHelpHref} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-5 w-5 text-emerald-600" />
                    مساعدة واتساب
                  </a>
                </Button>
              )}
            </div>

            <div className="text-center">
              <button
                type="button"
                onClick={resetFlow}
                className="font-bold text-muted-foreground transition-colors hover:text-rose-500"
              >
                إلغاء والعودة لاختيار الباقة
              </button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'success' && (
        <Card className="mx-auto w-full max-w-2xl overflow-hidden rounded-[2rem] border-0 bg-card text-card-foreground shadow-2xl sm:rounded-[3rem]">
          <CardContent className="space-y-6 p-8 text-center sm:p-10">
            <div className="mx-auto flex h-28 w-28 animate-in items-center justify-center rounded-full bg-emerald-50 zoom-in duration-500 dark:bg-emerald-500/10">
              <CheckCircle2 className="h-16 w-16 text-emerald-500" />
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
                تم تأكيد الدفع بنجاح
              </h2>
              <p className="font-bold leading-relaxed text-muted-foreground">
                {serverMessage ||
                  `أهلاً بك في ${selected.name}. تم تأكيد دفع ${amount} ج.م، ويُفعَّل اشتراكك على حسابك تلقائياً خلال لحظات.`}
              </p>
              {currentPlan === selectedPlan && expiresAt && (
                <p className="font-black text-emerald-600 dark:text-emerald-400">
                  اشتراكك مفعّل حتى {formatDate(expiresAt)}.
                </p>
              )}
            </div>
            <div className="inline-flex max-w-full items-center gap-3 rounded-2xl bg-muted/60 p-4">
              <span className="shrink-0 text-xs font-bold text-muted-foreground">
                الرقم المرجعي
              </span>
              <code dir="ltr" className="break-all font-mono font-black">
                {reference}
              </code>
              <Button
                variant="outline"
                size="icon"
                onClick={copyReference}
                className="shrink-0 rounded-xl"
                aria-label="نسخ الرقم المرجعي"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <Button
                onClick={() => router.push('/')}
                className="h-14 rounded-2xl px-10 text-lg font-black shadow-lg shadow-primary/20"
              >
                الذهاب إلى لوحة التحكم
              </Button>
              <Button
                variant="outline"
                onClick={resetFlow}
                className="h-14 rounded-2xl px-8 font-black"
              >
                عرض الباقات
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {step === 'rejected' && (
        <Card className="mx-auto w-full max-w-2xl overflow-hidden rounded-[2rem] border-0 bg-card text-card-foreground shadow-2xl sm:rounded-[3rem]">
          <CardContent className="space-y-6 p-8 text-center sm:p-10">
            <div className="mx-auto flex h-28 w-28 animate-in items-center justify-center rounded-full bg-rose-50 zoom-in duration-500 dark:bg-rose-500/10">
              <XCircle className="h-16 w-16 text-rose-500" />
            </div>
            <div className="space-y-2">
              <h2 className="text-3xl font-black text-rose-600 dark:text-rose-400">
                لم يكتمل الدفع
              </h2>
              <p className="font-bold leading-relaxed text-muted-foreground">
                {serverMessage ||
                  'تم رفض عملية الدفع أو إلغاؤها من المحفظة، ولم يتم خصم أي مبلغ. تأكد من رصيد محفظتك وحاول مرة أخرى.'}
              </p>
            </div>
            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <Button
                onClick={() => setStep('pay')}
                className="h-14 rounded-2xl px-10 text-lg font-black shadow-lg shadow-primary/20"
              >
                المحاولة مرة أخرى
              </Button>
              {rejectedHelpHref && (
                <Button asChild variant="outline" className="h-14 gap-2 rounded-2xl px-8 font-black">
                  <a href={rejectedHelpHref} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-5 w-5 text-emerald-600" />
                    مساعدة واتساب
                  </a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
