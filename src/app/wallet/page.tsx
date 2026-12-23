'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import {
  ArrowDownToLine,
  ArrowLeft,
  BadgeCheck,
  Banknote,
  Clock3,
  Loader2,
  MessageCircle,
  Phone,
  Percent,
  ShieldCheck,
  TrendingUp,
  Wallet,
  XCircle,
} from 'lucide-react';

import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { PageHeader, PageHeaderTitle, PageHeaderDescription } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { createNotification } from '@/lib/notifications';
import { cn } from '@/lib/utils';
import {
  normalizeEgyptianMobile,
  WALLET_METHOD_LIST,
  WALLET_METHODS,
  type WalletMethod,
} from '@/lib/worker';
import { notifyPlatformEvent } from '@/lib/telegram-events';

/**
 * محفظة المدرس.
 *
 * مصادر البيانات:
 *  - الرصيد من users/{uid}.walletBalance، وإجمالي المكتسب من
 *    walletEarnedTotal (نفس الاسم الذي يكتبه الـ Worker)، والعمولة
 *    تُجمع من feePayments إن لم يوجد إجمالي محفوظ.
 *  - مدفوعات أولياء الأمور من مجموعة feePayments حيث teacherId == uid.
 *  - طلبات السحب في مجموعة withdrawalRequests.
 *
 * الصفحة تتعامل مع غياب الصلاحية برسالة واضحة بدل الانهيار.
 */

interface FeePayment {
  amount?: number;
  netAmount?: number;
  commission?: number;
  studentName?: string;
  parentName?: string;
  status?: string;
  method?: string;
  reference?: string;
  createdAt?: unknown;
}

interface WithdrawalRequest {
  amount?: number;
  method?: string;
  number?: string;
  status?: string;
  createdAt?: unknown;
}

function toNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function formatMoney(value: number): string {
  return `${value.toLocaleString('ar-EG', { maximumFractionDigits: 2 })} ج.م`;
}

function formatDate(value: unknown): string {
  let date: Date | null = null;
  if (value && typeof value === 'object' && 'toDate' in value) {
    const maybe = (value as { toDate?: unknown }).toDate;
    if (typeof maybe === 'function') date = (maybe as () => Date).call(value);
  } else if (typeof value === 'string' || typeof value === 'number') {
    date = new Date(value);
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function dateMillis(value: unknown): number {
  if (value && typeof value === 'object' && 'toMillis' in value) {
    const maybe = (value as { toMillis?: unknown }).toMillis;
    if (typeof maybe === 'function') return (maybe as () => number).call(value);
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const time = new Date(value).getTime();
    return Number.isNaN(time) ? 0 : time;
  }
  return 0;
}

function StatusBadge({ status }: { status?: string }) {
  if (status === 'completed' || status === 'approved' || status === 'paid') {
    return (
      <Badge className="bg-emerald-500 font-black rounded-lg gap-1">
        <BadgeCheck className="h-3.5 w-3.5" />
        مكتمل
      </Badge>
    );
  }
  if (status === 'rejected' || status === 'failed' || status === 'cancelled') {
    return (
      <Badge className="bg-rose-500 font-black rounded-lg gap-1">
        <XCircle className="h-3.5 w-3.5" />
        مرفوض
      </Badge>
    );
  }
  return (
    <Badge className="bg-amber-400 text-slate-900 font-black rounded-lg gap-1">
      <Clock3 className="h-3.5 w-3.5" />
      قيد المراجعة
    </Badge>
  );
}

export default function WalletPage() {
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();

  const userRef = useMemoFirebase(
    () => (user ? doc(firestore, 'users', user.uid) : null),
    [user, firestore],
  );
  const { data: userProfile, isLoading: isProfileLoading } = useDoc<any>(userRef);

  // ملحوظة: نستخدم onSnapshot مباشرة بدل useCollection هنا عمداً؛ لأن
  // useCollection يبثّ خطأ الصلاحيات إلى FirebaseErrorListener الذي يرميه
  // فيسقط التطبيق كله. وطالما قواعد feePayments/withdrawalRequests لم تُفعَّل
  // بعد، يجب أن يظهر الخطأ داخل هذه الصفحة فقط. وبدون orderBy حتى لا نحتاج
  // فهرساً مركباً — الترتيب يتم في الواجهة.
  const [feePayments, setFeePayments] = useState<Array<FeePayment & { id: string }>>([]);
  const [isFeePaymentsLoading, setIsFeePaymentsLoading] = useState(true);
  const [feePaymentsError, setFeePaymentsError] = useState(false);

  useEffect(() => {
    if (!user) {
      setFeePayments([]);
      setIsFeePaymentsLoading(false);
      return;
    }
    setIsFeePaymentsLoading(true);
    const unsubscribe = onSnapshot(
      query(collection(firestore, 'feePayments'), where('teacherId', '==', user.uid)),
      (snapshot) => {
        setFeePayments(
          snapshot.docs.map((d) => ({ ...(d.data() as FeePayment), id: d.id })),
        );
        setFeePaymentsError(false);
        setIsFeePaymentsLoading(false);
      },
      () => {
        setFeePayments([]);
        setFeePaymentsError(true);
        setIsFeePaymentsLoading(false);
      },
    );
    return unsubscribe;
  }, [user, firestore]);

  const [withdrawalRequests, setWithdrawalRequests] = useState<
    Array<WithdrawalRequest & { id: string }>
  >([]);
  const [isWithdrawalsLoading, setIsWithdrawalsLoading] = useState(true);
  const [withdrawalsError, setWithdrawalsError] = useState(false);

  useEffect(() => {
    if (!user) {
      setWithdrawalRequests([]);
      setIsWithdrawalsLoading(false);
      return;
    }
    setIsWithdrawalsLoading(true);
    const unsubscribe = onSnapshot(
      query(collection(firestore, 'withdrawalRequests'), where('teacherId', '==', user.uid)),
      (snapshot) => {
        setWithdrawalRequests(
          snapshot.docs.map((d) => ({ ...(d.data() as WithdrawalRequest), id: d.id })),
        );
        setWithdrawalsError(false);
        setIsWithdrawalsLoading(false);
      },
      () => {
        setWithdrawalRequests([]);
        setWithdrawalsError(true);
        setIsWithdrawalsLoading(false);
      },
    );
    return unsubscribe;
  }, [user, firestore]);

  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<WalletMethod>('vf_cash');
  const [number, setNumber] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const balance = toNumber(userProfile?.walletBalance);
  // الـ Worker يكتب walletEarnedTotal؛ الأسماء الأخرى بدائل قديمة فقط.
  const totalEarned = toNumber(
    userProfile?.walletEarnedTotal ?? userProfile?.walletTotalEarned ?? userProfile?.totalEarned,
  );
  const withdrawnTotal = withdrawalRequests.filter(r=>r.status==='paid'||r.status==='approved'||r.status==='completed').reduce((s,r)=>s+toNumber(r.amount),0);
  const monthIncome = feePayments.filter(p=>{const d=new Date(dateMillis(p.createdAt));const n=new Date();return d.getMonth()===n.getMonth()&&d.getFullYear()===n.getFullYear();}).reduce((s,p)=>s+toNumber(p.netAmount??p.amount),0);
  const last6 = Array.from({length:6},(_,i)=>{const n=new Date();const d=new Date(n.getFullYear(),n.getMonth()-(5-i),1);const v=feePayments.filter(p=>{const x=new Date(dateMillis(p.createdAt));return x.getMonth()===d.getMonth()&&x.getFullYear()===d.getFullYear();}).reduce((s,p)=>s+toNumber(p.netAmount??p.amount),0);return{label:d.toLocaleDateString('ar-EG',{month:'short'}),value:v};});
  const max6=Math.max(...last6.map(x=>x.value),1);
  const [commissionRate,setCommissionRate]=useState(5);
  useEffect(()=>onSnapshot(doc(firestore,'appConfig','global'),s=>{const v=Number(s.data()?.withdrawalCommissionRate);if(Number.isFinite(v)&&v>=0&&v<=100)setCommissionRate(v);},()=>{}),[firestore]);
  const withdrawAmount=Number(amountInput)||0;
  const withdrawFee=Math.round(withdrawAmount*commissionRate)/100;
  const withdrawNet=Math.max(withdrawAmount-withdrawFee,0);

  const sortedFeePayments = useMemo(
    () =>
      [...feePayments].sort(
        (a, b) => dateMillis(b.createdAt) - dateMillis(a.createdAt),
      ),
    [feePayments],
  );

  const sortedWithdrawals = useMemo(
    () =>
      [...withdrawalRequests].sort(
        (a, b) => dateMillis(b.createdAt) - dateMillis(a.createdAt),
      ),
    [withdrawalRequests],
  );

  // المبلغ المحجوز في طلبات سحب لم تُحسم بعد، حتى لا يُطلب نفس الرصيد مرتين.
  const pendingWithdrawalsTotal = useMemo(
    () =>
      sortedWithdrawals
        .filter((request) => !request.status || request.status === 'pending')
        .reduce((sum, request) => sum + toNumber(request.amount), 0),
    [sortedWithdrawals],
  );
  const availableBalance = Math.max(balance - pendingWithdrawalsTotal, 0);

  const handleWithdraw = async () => {
    if (!user) return;

    const amount = Number(amountInput);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('أدخل مبلغ سحب صحيحاً أكبر من صفر.');
      return;
    }
    if (amount > availableBalance) {
      setFormError(
        pendingWithdrawalsTotal > 0
          ? `المبلغ أكبر من المتاح للسحب (${formatMoney(availableBalance)}) بعد خصم طلباتك قيد المراجعة.`
          : `المبلغ أكبر من رصيدك الحالي (${formatMoney(balance)}).`,
      );
      return;
    }
    const normalizedNumber = normalizeEgyptianMobile(number);
    if (!normalizedNumber) {
      setFormError('أدخل رقم محفظة مصري صحيح مكوّناً من 11 رقماً يبدأ بـ 01.');
      return;
    }

    setFormError('');
    setIsSubmitting(true);
    try {
      await addDoc(collection(firestore, 'withdrawalRequests'), {
        teacherId: user.uid,
        amount,
        commissionRate,
        commission: withdrawFee,
        netAmount: withdrawNet,
        method,
        number: normalizedNumber,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      notifyPlatformEvent('withdrawal_requested', `المبلغ: ${amount} جنيه — الصافي: ${withdrawNet} جنيه — ${WALLET_METHODS[method].name}`);
      void createNotification(firestore, user.uid, {
        title: 'تم استلام طلب السحب',
        body: `طلب سحب ${formatMoney(amount)} إلى ${WALLET_METHODS[method].name} قيد المراجعة، وهنبلغك هنا أول ما يتحدث.`,
        type: 'withdrawal',
        href: '/wallet',
      });
      setAmountInput('');
      toast({
        title: 'تم إرسال طلب السحب',
        description: `طلب سحب ${formatMoney(amount)} إلى ${WALLET_METHODS[method].name} قيد المراجعة الآن.`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'تعذّر إرسال طلب السحب',
        description:
          'قد تكون صلاحيات المحفظة غير مفعّلة بعد على حسابك. حاول مرة أخرى أو تواصل مع الدعم.',
      });
    } finally {
      setIsSubmitting(false);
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
        <p className="text-slate-500 font-bold">يرجى تسجيل الدخول لعرض محفظتك وطلب السحب.</p>
        <Button onClick={() => router.push('/login')} className="rounded-xl h-12 px-8 font-black">
          ذهاب لتسجيل الدخول
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 max-w-6xl mx-auto pb-24 px-4 animate-in fade-in duration-700">
      <div className="flex justify-between items-start gap-4">
        <PageHeader className="border-0 pb-0">
          <div className="flex items-center gap-3 text-emerald-600 mb-2">
            <div className="p-3 bg-emerald-500/10 rounded-2xl">
              <Wallet className="h-6 w-6" />
            </div>
            <PageHeaderTitle className="text-3xl font-black">محفظتي</PageHeaderTitle>
          </div>
          <PageHeaderDescription>
            رصيدك من مدفوعات أولياء الأمور، وسجل العمليات، وطلبات السحب إلى محفظتك الإلكترونية.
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

      {/* الرصيد والإحصائيات */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-0 shadow-2xl rounded-[2.5rem] overflow-hidden bg-slate-900 text-white">
          <CardContent className="p-8 space-y-3">
            <div className="flex items-center gap-3 text-white/60 font-black">
              <Wallet className="h-5 w-5" />
              الرصيد الحالي
            </div>
            {isProfileLoading ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : (
              <p className="text-4xl font-black">{formatMoney(balance)}</p>
            )}
            <p className="font-bold text-white/60">
              المتاح للسحب الآن: <span className="text-emerald-400 font-black">{formatMoney(availableBalance)}</span>
              {pendingWithdrawalsTotal > 0 && (
                <> — منها {formatMoney(pendingWithdrawalsTotal)} في طلبات قيد المراجعة</>
              )}
            </p>
            <Button
              type="button"
              onClick={() => router.push('/plans')}
              disabled={availableBalance <= 0}
              className="h-12 w-full rounded-2xl bg-emerald-500 font-black text-white shadow-lg shadow-emerald-500/20 hover:bg-emerald-600"
            >
              <Wallet className="ml-2 h-5 w-5" />
              اشتري باقة من رصيد محفظتي
            </Button>
            <p className="text-sm font-bold text-white/60">تقدر تشتري أي باقة من رصيدك على المنصة، وهيتخصم منها على طول.</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-xl rounded-[2.5rem] overflow-hidden bg-white dark:bg-slate-900">
          <CardContent className="p-8 space-y-3">
            <div className="flex items-center gap-3 text-slate-400 font-black">
              <TrendingUp className="h-5 w-5 text-emerald-500" />
              إجمالي المكتسب
            </div>
            <p className="text-4xl font-black">{formatMoney(totalEarned)}</p>
            <p className="font-bold text-slate-400">مجموع ما دخل محفظتك من مدفوعات أولياء الأمور.</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-xl rounded-[2.5rem] overflow-hidden bg-white dark:bg-slate-900">
          <CardContent className="p-8 space-y-3">
            <div className="flex items-center gap-3 text-slate-400 font-black">
              <Percent className="h-5 w-5 text-amber-500" />
              دخل الشهر ده
            </div>
            <p className="text-4xl font-black">{formatMoney(monthIncome)}</p>
            <p className="font-bold text-slate-400">من {feePayments.length} عملية تحصيل، وسحبت قبل كده {formatMoney(withdrawnTotal)}.</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-xl rounded-[2.5rem] bg-white dark:bg-slate-900"><CardContent className="p-8">
        <p className="font-black text-lg mb-5">دخلك آخر 6 شهور</p>
        <div className="flex items-end gap-3 h-36" dir="ltr">{last6.map(m=>(<div key={m.label} className="flex-1 flex flex-col items-center gap-2"><span className="text-xs font-black text-emerald-600">{m.value?formatMoney(m.value):''}</span><div className="w-full rounded-t-2xl bg-gradient-to-t from-emerald-600 to-emerald-400" style={{height:`${Math.max(m.value/max6*100,3)}%`}} /><span className="text-xs font-bold text-slate-400">{m.label}</span></div>))}</div>
      </CardContent></Card>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
        {/* طلب سحب */}
        <Card className="lg:col-span-2 border-0 shadow-2xl rounded-[2.5rem] overflow-hidden bg-white dark:bg-slate-900">
          <CardHeader className="bg-emerald-500/5 border-b p-8">
            <CardTitle className="text-xl font-black flex items-center gap-3">
              <span className="w-11 h-11 bg-emerald-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                <ArrowDownToLine className="h-5 w-5" />
              </span>
              طلب سحب جديد
            </CardTitle>
          </CardHeader>
          <CardContent className="p-8 space-y-6">
            <div className="space-y-3">
              <Label htmlFor="withdraw-amount" className="font-black">
                المبلغ (ج.م)
              </Label>
              <div className="relative">
                <Banknote className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-emerald-600" />
                <Input
                  id="withdraw-amount"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(
                      e.target.value
                        .replace(/[^\d.]/g, '')
                        .replace(/(\..*)\./g, '$1')
                        .replace(/^(\d+\.\d{2}).*$/, '$1'),
                    );
                    setFormError('');
                  }}
                  className="h-14 rounded-2xl bg-muted/50 border-0 pr-12 text-left font-mono text-lg font-bold"
                />
              </div>
              <button
                type="button"
                onClick={() => setAmountInput(String(availableBalance))}
                disabled={availableBalance <= 0}
                className="text-sm font-black text-emerald-600 hover:underline disabled:text-slate-300 disabled:no-underline"
              >
                سحب كل المتاح ({formatMoney(availableBalance)})
              </button>
            </div>

            <div className="space-y-3">
              <Label className="font-black">محفظة الاستلام</Label>
              <div className="grid grid-cols-3 gap-2">
                {WALLET_METHOD_LIST.map((wallet) => (
                  <button
                    key={wallet.id}
                    type="button"
                    onClick={() => setMethod(wallet.id)}
                    className={cn(
                      'rounded-2xl border-2 px-2 py-3 text-center transition-all font-black text-sm',
                      method === wallet.id
                        ? 'border-emerald-500 bg-emerald-500/5 ring-4 ring-emerald-500/10'
                        : 'border-slate-200 dark:border-slate-700 hover:border-emerald-500/40',
                    )}
                  >
                    {wallet.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <Label htmlFor="withdraw-number" className="font-black">
                رقم المحفظة
              </Label>
              <div className="relative">
                <Phone className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-emerald-600" />
                <Input
                  id="withdraw-number"
                  inputMode="tel"
                  dir="ltr"
                  placeholder="01xxxxxxxxx"
                  value={number}
                  onChange={(e) => {
                    setNumber(e.target.value);
                    setFormError('');
                  }}
                  className="h-14 rounded-2xl bg-muted/50 border-0 pr-12 text-left font-mono text-lg font-bold"
                />
              </div>
            </div>

            {withdrawAmount>0 && (
              <div className="rounded-2xl bg-amber-500/10 p-4 space-y-1 font-black text-sm">
                <p className="flex justify-between"><span>عمولة السحب ({commissionRate}%)</span><span>{formatMoney(withdrawFee)}</span></p>
                <p className="flex justify-between text-emerald-600"><span>هيوصلك</span><span>{formatMoney(withdrawNet)}</span></p>
              </div>
            )}
            {formError && <p className="text-sm font-bold text-rose-500">{formError}</p>}

            <Button
              onClick={handleWithdraw}
              disabled={isSubmitting || availableBalance <= 0}
              className="w-full h-14 rounded-2xl font-black text-lg gap-2 bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/20"
            >
              {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowDownToLine className="h-5 w-5" />}
              {isSubmitting ? 'جاري إرسال الطلب…' : 'إرسال طلب السحب'}
            </Button>
            <Button asChild className="w-full h-14 rounded-2xl font-black text-lg gap-2 bg-[#25D366] text-white shadow-lg shadow-[#25D366]/25 hover:bg-[#1eb85a]">
              <a href={`https://wa.me/201550729858?text=${encodeURIComponent(`أهلاً، عايز أسحب من رصيدي في منصة الحضور.${amountInput ? ` المبلغ: ${amountInput} ج.م.` : ''} طريقة الاستلام: ${WALLET_METHODS[method].name}.${number ? ` رقم المحفظة: ${number}.` : ''}${user?.email ? ` حسابي: ${user.email}` : ''}`)}`} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="h-5 w-5" /> السحب عبر واتساب الدعم
              </a>
            </Button>
            <p className="text-xs font-bold text-slate-400 leading-relaxed text-center">
              اسحب بطلب من هنا عبر طرق الدفع، أو كلّم الدعم على واتساب. يُراجع طلب السحب من إدارة المنصة ثم يُحوَّل المبلغ إلى محفظتك.
            </p>
          </CardContent>
        </Card>

        {/* السجلات */}
        <div className="lg:col-span-3 space-y-8">
          <Card className="border-0 shadow-xl rounded-[2.5rem] overflow-hidden bg-white dark:bg-slate-900">
            <CardHeader className="p-8 pb-4">
              <CardTitle className="text-xl font-black">مدفوعات أولياء الأمور</CardTitle>
            </CardHeader>
            <CardContent className="p-8 pt-2">
              {isFeePaymentsLoading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : feePaymentsError ? (
                <p className="font-bold text-amber-600 leading-relaxed py-4">
                  سجل مدفوعات أولياء الأمور غير متاح حالياً على حسابك. إن استمر ذلك تواصل مع الدعم الفني.
                </p>
              ) : sortedFeePayments.length === 0 ? (
                <p className="font-bold text-slate-400 leading-relaxed py-4">
                  لا توجد مدفوعات بعد. عندما يدفع ولي أمر مصروفات طالب عبر المنصة ستظهر العملية هنا ويُضاف
                  صافي المبلغ إلى رصيدك.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sortedFeePayments.map((payment) => (
                    <li key={payment.id} className="py-4 flex items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <p className="font-black truncate">
                          {payment.studentName || payment.parentName || 'دفعة ولي أمر'}
                        </p>
                        <p className="text-xs font-bold text-slate-400">
                          {formatDate(payment.createdAt)}
                          {payment.method && WALLET_METHODS[payment.method as WalletMethod]
                            ? ` — ${WALLET_METHODS[payment.method as WalletMethod].name}`
                            : ''}
                        </p>
                      </div>
                      <div className="text-left shrink-0 space-y-1">
                        <p className="font-black text-emerald-600">
                          +{formatMoney(toNumber(payment.netAmount ?? payment.amount))}
                        </p>
                        <StatusBadge status={payment.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="border-0 shadow-xl rounded-[2.5rem] overflow-hidden bg-white dark:bg-slate-900">
            <CardHeader className="p-8 pb-4">
              <CardTitle className="text-xl font-black">طلبات السحب السابقة</CardTitle>
            </CardHeader>
            <CardContent className="p-8 pt-2">
              {isWithdrawalsLoading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : withdrawalsError ? (
                <p className="font-bold text-amber-600 leading-relaxed py-4">
                  سجل طلبات السحب غير متاح حالياً على حسابك. إن استمر ذلك تواصل مع الدعم الفني.
                </p>
              ) : sortedWithdrawals.length === 0 ? (
                <p className="font-bold text-slate-400 leading-relaxed py-4">
                  لم تطلب سحباً من قبل. أول طلب سحب ترسله سيظهر هنا مع حالته.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sortedWithdrawals.map((request) => (
                    <li key={request.id} className="py-4 flex items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <p className="font-black">
                          {request.method && WALLET_METHODS[request.method as WalletMethod]
                            ? WALLET_METHODS[request.method as WalletMethod].name
                            : 'محفظة إلكترونية'}
                          {request.number && (
                            <span dir="ltr" className="font-mono text-slate-400 text-sm ms-2">
                              {request.number}
                            </span>
                          )}
                        </p>
                        <p className="text-xs font-bold text-slate-400">{formatDate(request.createdAt)}</p>
                      </div>
                      <div className="text-left shrink-0 space-y-1">
                        <p className="font-black">{formatMoney(toNumber(request.amount))}</p>
                        <StatusBadge status={request.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
