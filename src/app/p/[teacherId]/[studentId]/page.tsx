'use client';

import { useParams } from 'next/navigation';
import { useDatabase } from '@/firebase';
import { ref, onValue } from 'firebase/database';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  Loader2, 
  User, 
  GraduationCap, 
  CalendarCheck, 
  Wallet, 
  CheckCircle2, 
  XCircle, 
  Trophy, 
  Activity, 
  Info,
  Calendar,
  Award,
  Clock,
  MessageCircle,
  AlertTriangle
} from 'lucide-react';
import { format, parse } from 'date-fns';
import { ar } from 'date-fns/locale';
import { Badge } from '@/components/ui/badge';
import Image from 'next/image';
import { useAppConfig } from '@/hooks/use-app-config';
import { useState, useEffect, useMemo, useRef } from 'react';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import {
  createFeesPayment,
  normalizeEgyptianMobile,
  paymentStatus,
  whatsAppHref,
  workerErrorMessage,
  type WalletMethod,
} from '@/lib/worker';

/** RTDB قد يرجّع القوائم ككائنات بمفاتيح رقمية بدل مصفوفات. */
function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value.filter(Boolean) as T[];
  if (value && typeof value === 'object') {
    return Object.values(value as Record<string, T>).filter(Boolean);
  }
  return [];
}

function safeMonthLabel(month: unknown): string {
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return 'شهر غير محدد';
  return format(parse(month, 'yyyy-MM', new Date()), 'MMMM yyyy', { locale: ar });
}

/** المحفظة المتوقعة من بداية الرقم: 010 فودافون، 011 اتصالات، 012 أورنج. */
function walletMethodForNumber(raw: string): WalletMethod | null {
  const digits = raw.replace(/\D/g, '');
  const local = digits.startsWith('20') && digits.length === 12 ? `0${digits.slice(2)}` : digits;
  if (local.startsWith('010')) return 'vf_cash';
  if (local.startsWith('011')) return 'et_cash';
  if (local.startsWith('012')) return 'or_cash';
  return null;
}

function safeDateLabel(value: unknown, pattern: string): string {
  const date = new Date(value as string);
  return Number.isNaN(date.getTime()) ? 'تاريخ غير محدد' : format(date, pattern, { locale: ar });
}

export default function ParentPortalPage() {
  const params = useParams();
  const teacherId = params.teacherId as string;
  const studentId = params.studentId as string;
  const database = useDatabase();
  const { config } = useAppConfig();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // دفع المصاريف أونلاين (محافظ مصرية عبر Worker الحضور).
  // الرابط الخاص بكل طالب هو نفس مسار الصفحة: /p/{teacherId}/{studentId}
  const [feeAmount, setFeeAmount] = useState('');
  const [feeMonth, setFeeMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [feeMethod, setFeeMethod] = useState('vf_cash');
  const [feeNumber, setFeeNumber] = useState('');
  const [feeState, setFeeState] = useState<'idle' | 'creating' | 'pending' | 'success' | 'rejected' | 'timeout' | 'error'>('idle');
  const [feeMessage, setFeeMessage] = useState('');
  const [feeReference, setFeeReference] = useState('');
  const feePrefilledRef = useRef(false);
  const feePollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // تعبئة مبلغ الشهر والشهر مرة واحدة من بيانات الطالب إن وجدت.
  useEffect(() => {
    if (!data || feePrefilledRef.current) return;
    feePrefilledRef.current = true;
    const knownAmount =
      data.info?.monthlyFee ?? data.info?.feeAmount ??
      data.monthlyFee ?? data.feeAmount ??
      data.payments?.[0]?.amount;
    if (knownAmount != null && Number(knownAmount) > 0) {
      setFeeAmount(String(Math.round(Number(knownAmount))));
    }
    if (data.outstandingMonths?.length > 0) {
      setFeeMonth(data.outstandingMonths[0]);
    }
  }, [data]);

  // إيقاف متابعة حالة الدفع عند مغادرة الصفحة.
  useEffect(() => {
    return () => {
      if (feePollTimerRef.current) clearTimeout(feePollTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!database || !teacherId || !studentId) return;

    const portalRef = ref(database, `portal/${teacherId}/${studentId}`);
    const unsubscribe = onValue(portalRef, (snapshot) => {
      const raw = snapshot.val();
      setData(
        raw
          ? {
              ...raw,
              info: raw.info || {},
              attendance: asArray(raw.attendance),
              exams: asArray(raw.exams),
              payments: asArray(raw.payments),
              outstandingMonths: asArray<string>(raw.outstandingMonths).filter((m) =>
                /^\d{4}-(0[1-9]|1[0-2])$/.test(m),
              ),
            }
          : null,
      );
      setLoading(false);
    }, (error) => {
      console.error(error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [database, teacherId, studentId]);

  const stats = useMemo(() => {
    if (!data?.attendance || data.attendance.length === 0) return { rate: 0, present: 0, absent: 0, status: 'لا توجد بيانات' };
    const presentCount = data.attendance.filter((a: any) => a.status === 'present').length;
    const totalCount = data.attendance.length;
    const rate = Math.round((presentCount / totalCount) * 100);
    
    let status = 'ممتاز';
    if (rate < 80) status = 'جيد جداً';
    if (rate < 60) status = 'مقبول';
    if (rate < 50) status = 'يحتاج متابعة';

    return { rate, present: presentCount, absent: totalCount - presentCount, status };
  }, [data]);

  const pollFeeStatus = (reference: string, attempt: number) => {
    // متابعة الحالة كل 4 ثواني لحد 3 دقائق تقريباً.
    if (attempt > 45) {
      setFeeState('timeout');
      setFeeMessage('لسه ما وصلناش تأكيد نهائي. لو أكّدت الدفع من محفظتك واتخصم المبلغ، ما تدفعش تاني وتواصل مع المعلم برقم العملية اللي تحت.');
      return;
    }
    feePollTimerRef.current = setTimeout(async () => {
      try {
        const result = await paymentStatus(reference);
        if (result.status === 'completed') {
          setFeeState('success');
          setFeeMessage('تم دفع المصاريف بنجاح. احتفظ برقم العملية، والمعلم هيأكّد الاستلام في سجل الطالب.');
          return;
        }
        if (result.status === 'rejected') {
          setFeeState('rejected');
          setFeeMessage(result.message || 'العملية اترفضت من المحفظة، جرّب الدفع من جديد.');
          return;
        }
      } catch {
        // خطأ شبكة مؤقت: نكمل المتابعة.
      }
      pollFeeStatus(reference, attempt + 1);
    }, 4000);
  };

  const handlePayFees = async () => {
    const amount = Number(feeAmount);
    const number = normalizeEgyptianMobile(feeNumber) || '';
    if (!Number.isInteger(amount) || amount < 5 || amount > 10000) {
      setFeeState('error');
      setFeeMessage('مبلغ المصاريف لازم يكون رقم صحيح من 5 لـ10000 جنيه.');
      return;
    }
    if (feeMethod === 'or_cash' && amount <= 10) {
      setFeeState('error');
      setFeeMessage('أورنج كاش بيقبل مبالغ أكبر من 10 جنيه بس. زوّد المبلغ أو اختر محفظة تانية.');
      return;
    }
    if (!/^01[0125]\d{8}$/.test(number)) {
      setFeeState('error');
      setFeeMessage('رقم المحفظة لازم يكون 11 رقم ويبدأ بـ010 أو 011 أو 012 أو 015.');
      return;
    }
    setFeeState('creating');
    setFeeMessage('');
    setFeeReference('');
    try {
      const result = await createFeesPayment({
        teacherId,
        studentId,
        studentName: data?.info?.name || undefined,
        amount,
        number,
        method: feeMethod as WalletMethod,
        month: feeMonth || undefined,
      });
      setFeeReference(result.reference);
      setFeeState('pending');
      setFeeMessage(result.message);
      pollFeeStatus(result.reference, 1);
    } catch (error) {
      setFeeState('error');
      setFeeMessage(workerErrorMessage(error, 'تعذّر الاتصال بخدمة الدفع، اتأكد من الإنترنت وجرّب تاني.'));
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center h-screen gap-6 bg-muted/50">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
        <p className="font-black text-muted-foreground animate-pulse text-lg">جاري جلب تقرير الطالب...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center h-screen text-center px-4 bg-muted/50">
        <div className="p-10 bg-card text-card-foreground rounded-[3rem] shadow-2xl border-2 border-dashed border-rose-500/20 max-w-sm">
            <div className="w-20 h-20 bg-rose-500/10 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Info className="h-10 w-10 text-rose-500" />
            </div>
            <h1 className="text-2xl font-black text-foreground">التقرير غير جاهز</h1>
            <p className="text-muted-foreground mt-3 font-bold leading-relaxed">يرجى الطلب من المعلم تحديث سجل الطالب لتفعيل هذا الرابط.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground pb-24 px-4 sm:px-6 font-body" dir="rtl">
      <div className="max-w-5xl mx-auto pt-8 space-y-8">
        
        {/* Header Section with Teacher Info */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-card text-card-foreground p-6 rounded-[2.5rem] shadow-sm border border-border">
            <div className="flex items-center gap-4">
                <div className="relative w-16 h-16 rounded-2xl overflow-hidden shadow-md border-2 border-white bg-muted/50">
                    {config.appLogo ? <Image src={config.appLogo} alt={config.appName} fill sizes="64px" className="object-contain p-2" /> : null}
                </div>
                <div>
                    <h1 className="text-xl font-black text-foreground leading-none mb-1">تقرير الحضور الذكي</h1>
                    <p className="text-xs text-muted-foreground font-bold">بوابة المتابعة المباشرة للأهل</p>
                </div>
            </div>
            
            <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="text-center sm:text-right">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">المعلم المسؤول</p>
                    <h4 className="text-base font-black text-primary">{data.info.teacherName || 'المعلم'}</h4>
                </div>
                {data.info.teacherPhone && whatsAppHref(String(data.info.teacherPhone), 'أهلاً، أتابع تقرير ابني/ابنتي على منصة الحضور.') && (
                    <Button asChild variant="outline" className="rounded-2xl h-12 gap-2 border-emerald-500/20 text-emerald-600 hover:bg-emerald-500/10 font-bold">
                        <a href={whatsAppHref(String(data.info.teacherPhone), 'أهلاً، أتابع تقرير ابني/ابنتي على منصة الحضور.') as string} target="_blank" rel="noopener noreferrer">
                            <MessageCircle className="h-4 w-4" />
                            تواصل واتساب
                        </a>
                    </Button>
                )}
            </div>
        </div>

        {/* قسم المتأخرات المالية - يظهر فقط إذا وجدت */}
        {data.outstandingMonths && data.outstandingMonths.length > 0 && (
            <Card className="border-0 shadow-xl rounded-[2.5rem] bg-rose-500/10 border-r-8 border-rose-500 overflow-hidden animate-in slide-in-from-top-4 duration-500">
                <CardContent className="p-8 flex flex-col md:flex-row items-center justify-between gap-6">
                    <div className="flex items-center gap-5 text-center md:text-right">
                        <div className="p-4 bg-rose-500/100 text-white rounded-2xl shadow-lg shadow-rose-500/20">
                            <AlertTriangle className="h-8 w-8" />
                        </div>
                        <div>
                            <h3 className="text-xl font-black text-rose-700 dark:text-rose-300">المستحقات غير المسددة: {data.outstandingMonths.length} {data.outstandingMonths.length === 1 ? 'شهر' : 'شهور'}</h3>
                            <p className="text-sm font-bold text-rose-700/70 mt-1">يرجى العلم بوجود مستحقات لم يتم تسديدها عن الشهور التالية{Number(feeAmount) > 0 ? `، وإجمالي المستحق ${Number(feeAmount) * data.outstandingMonths.length} ج.م` : ''}:</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2 justify-center md:justify-end max-w-sm">
                        {data.outstandingMonths.map((m: string) => (
                            <Badge key={m} className="bg-rose-500/100 hover:bg-rose-600 text-white rounded-xl px-4 py-2 text-xs font-black border-0">
                                {safeMonthLabel(m)}
                            </Badge>
                        ))}
                    </div>
                </CardContent>
            </Card>
        )}

        {(!data.outstandingMonths || data.outstandingMonths.length === 0) && (
            <Card className="border-0 shadow-xl rounded-[2.5rem] bg-emerald-500/10 border-r-8 border-emerald-500 overflow-hidden">
                <CardContent className="p-8 flex items-center gap-5">
                    <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                    <div>
                        <h3 className="text-xl font-black text-emerald-700 dark:text-emerald-300">لا توجد مستحقات</h3>
                        <p className="text-sm font-bold text-emerald-700/70 mt-1">عدد الشهور غير المسددة: 0 — كل المستحقات مسددة.</p>
                    </div>
                </CardContent>
            </Card>
        )}

        {/* قسم دفع المصاريف أونلاين */}
        <Card className="border-0 shadow-xl rounded-[2.5rem] bg-card text-card-foreground overflow-hidden">
          <CardHeader className="p-8 border-b bg-emerald-500/100/5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/100 text-white rounded-xl shadow-lg">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-xl font-black text-foreground">دفع المصاريف أونلاين</CardTitle>
                <p className="text-xs font-bold text-muted-foreground mt-1">ادفع مصاريف الشهر من محفظتك (فودافون / أورنج / اتصالات كاش) من غير ما تروح للمعلم.</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-8 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="fee-amount" className="text-xs font-black text-muted-foreground">مبلغ الشهر (جنيه)</label>
                <input
                  id="fee-amount"
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={10000}
                  step={1}
                  value={feeAmount}
                  onChange={(e) => setFeeAmount(e.target.value)}
                  placeholder="مثال: 200"
                  disabled={feeState === 'creating' || feeState === 'pending'}
                  className="w-full h-12 rounded-2xl border border-border bg-muted/50 px-4 font-black text-foreground outline-none focus:border-emerald-400 focus:bg-card text-card-foreground disabled:opacity-60"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="fee-month" className="text-xs font-black text-muted-foreground">الشهر</label>
                <input
                  id="fee-month"
                  type="month"
                  value={feeMonth}
                  onChange={(e) => setFeeMonth(e.target.value)}
                  disabled={feeState === 'creating' || feeState === 'pending'}
                  className="w-full h-12 rounded-2xl border border-border bg-muted/50 px-4 font-black text-foreground outline-none focus:border-emerald-400 focus:bg-card text-card-foreground disabled:opacity-60"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="fee-method" className="text-xs font-black text-muted-foreground">المحفظة</label>
                <select
                  id="fee-method"
                  value={feeMethod}
                  onChange={(e) => setFeeMethod(e.target.value)}
                  disabled={feeState === 'creating' || feeState === 'pending'}
                  className="w-full h-12 rounded-2xl border border-border bg-muted/50 px-4 font-black text-foreground outline-none focus:border-emerald-400 focus:bg-card text-card-foreground disabled:opacity-60"
                >
                  <option value="vf_cash">فودافون كاش</option>
                  <option value="or_cash">أورنج كاش</option>
                  <option value="et_cash">اتصالات كاش</option>
                </select>
              </div>
              <div className="space-y-2">
                <label htmlFor="fee-number" className="text-xs font-black text-muted-foreground">رقم المحفظة</label>
                <input
                  id="fee-number"
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  value={feeNumber}
                  onChange={(e) => {
                    setFeeNumber(e.target.value);
                    const detected = walletMethodForNumber(e.target.value);
                    if (detected) setFeeMethod(detected);
                  }}
                  placeholder="01xxxxxxxxx"
                  disabled={feeState === 'creating' || feeState === 'pending'}
                  className="w-full h-12 rounded-2xl border border-border bg-muted/50 px-4 font-black text-foreground text-left outline-none focus:border-emerald-400 focus:bg-card text-card-foreground disabled:opacity-60"
                />
              </div>
            </div>

            <Button
              onClick={handlePayFees}
              disabled={feeState === 'creating' || feeState === 'pending' || feeState === 'success'}
              className="w-full h-14 rounded-2xl bg-emerald-500/100 hover:bg-emerald-600 text-white font-black text-base gap-2 disabled:opacity-70"
            >
              {(feeState === 'creating' || feeState === 'pending') && <Loader2 className="h-5 w-5 animate-spin" />}
              {feeState === 'creating' ? 'جاري إنشاء عملية الدفع...' :
               feeState === 'pending' ? 'في انتظار تأكيدك من المحفظة...' :
               feeState === 'success' ? 'تم الدفع بنجاح' :
               'ادفع المصاريف'}
            </Button>

            {feeMessage && (
              <div className={`flex items-start gap-3 p-4 rounded-2xl border font-bold text-sm leading-relaxed ${
                feeState === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400' :
                feeState === 'pending' ? 'bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-400' :
                'bg-rose-500/10 border-rose-500/20 text-rose-700'
              }`}>
                {feeState === 'success' ? <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" /> :
                 feeState === 'pending' ? <Clock className="h-5 w-5 shrink-0 mt-0.5" /> :
                 <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />}
                <span>{feeMessage}</span>
              </div>
            )}

            {feeReference && (
              <p className="text-center text-[11px] font-bold text-muted-foreground">
                رقم العملية: <span dir="ltr" className="font-black text-muted-foreground">{feeReference}</span>
              </p>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="border-0 shadow-xl rounded-[2.5rem] bg-primary text-white overflow-hidden relative group">
                <div className="absolute -top-10 -right-10 w-40 h-40 bg-card text-card-foreground/10 rounded-full blur-3xl" />
                <CardContent className="p-8 flex flex-col items-center text-center justify-center h-full relative z-10">
                    <div className="p-4 bg-card text-card-foreground/20 rounded-2xl mb-4 backdrop-blur-md">
                        <User className="h-10 w-10" />
                    </div>
                    <h2 className="text-2xl font-black mb-1 drop-shadow-sm">{data.info.name || 'الطالب'}</h2>
                    <div className="flex items-center gap-2 text-xs font-bold opacity-80">
                        <GraduationCap className="h-3.5 w-3.5" />
                        {data.info.grade || ''}
                    </div>
                </CardContent>
            </Card>

            <Card className="border-0 shadow-lg rounded-[2.5rem] bg-card text-card-foreground overflow-hidden">
                <CardContent className="p-8 space-y-6">
                    <div className="flex items-center justify-between">
                        <div className="p-3 bg-primary/10 text-blue-600 rounded-2xl">
                            <Activity className="h-6 w-6" />
                        </div>
                        <Badge variant="outline" className="rounded-full px-3 py-0.5 border-primary/20 text-blue-600 font-black text-[10px]">
                            المستوى: {stats.status}
                        </Badge>
                    </div>
                    <div>
                        <div className="flex justify-between items-end mb-2">
                            <h4 className="text-4xl font-black text-foreground">{stats.rate}%</h4>
                            <p className="text-[10px] font-bold text-muted-foreground">معدل الحضور</p>
                        </div>
                        <Progress value={stats.rate} className="h-3 bg-muted" />
                    </div>
                    <div className="flex gap-2">
                        <div className="bg-muted/50 flex-1 p-3 rounded-2xl text-center">
                            <span className="block text-[10px] font-bold text-muted-foreground">حضور</span>
                            <span className="text-lg font-black text-emerald-600">{stats.present}</span>
                        </div>
                        <div className="bg-muted/50 flex-1 p-3 rounded-2xl text-center">
                            <span className="block text-[10px] font-bold text-muted-foreground">غياب</span>
                            <span className="text-lg font-black text-rose-500">{stats.absent}</span>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <Card className="border-0 shadow-lg rounded-[2.5rem] bg-card text-card-foreground overflow-hidden">
                <CardContent className="p-8 space-y-6">
                    <div className="p-3 bg-amber-500/10 text-amber-600 rounded-2xl w-fit">
                        <Wallet className="h-6 w-6" />
                    </div>
                    <div>
                        <h4 className="text-2xl font-black text-foreground">
                            {data.payments?.[0] ? `${data.payments[0].amount} ج.م` : 'لا توجد دفعات'}
                        </h4>
                        <p className="text-[10px] font-bold text-muted-foreground mt-1">آخر دفعة مستلمة</p>
                    </div>
                    {data.payments?.[0] && (
                        <div className="flex items-center gap-3 p-3 bg-amber-500/100/5 rounded-2xl border border-amber-500/20">
                            <Calendar className="h-4 w-4 text-amber-600" />
                            <span className="text-xs font-black text-amber-700 dark:text-amber-400">
                                {safeMonthLabel(data.payments[0].month)}
                            </span>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Card className="border-0 shadow-xl rounded-[3rem] bg-card text-card-foreground overflow-hidden flex flex-col lg:col-span-2">
                <CardHeader className="p-8 border-b bg-primary/5">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-primary text-white rounded-xl shadow-lg">
                            <Trophy className="h-5 w-5" />
                        </div>
                        <CardTitle className="text-xl font-black text-foreground">نتائج الامتحانات</CardTitle>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        {data.exams && data.exams.length > 0 ? (
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead className="text-right px-4 py-4 sm:px-4 sm:px-8 sm:py-5 font-black text-muted-foreground">التاريخ</TableHead>
                                        <TableHead className="text-center py-5 font-black text-muted-foreground">الدرجة</TableHead>
                                        <TableHead className="text-center py-5 font-black text-muted-foreground">النسبة</TableHead>
                                        <TableHead className="text-center px-4 py-4 sm:px-4 sm:px-8 sm:py-5 font-black text-muted-foreground">الحالة</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {data.exams.map((exam: any) => {
                                        const percentage = exam.totalScore > 0 ? Math.min(100, Math.max(0, Math.round((exam.score / exam.totalScore) * 100))) : 0;
                                        return (
                                            <TableRow key={exam.id} className="hover:bg-muted/50/50 transition-colors border-b">
                                                <TableCell className="px-4 py-4 sm:px-4 sm:px-8 sm:py-5">
                                                    <div className="flex items-center gap-2 font-bold text-muted-foreground">
                                                        <Calendar className="h-4 w-4 opacity-30" />
                                                        {safeDateLabel(exam.date, 'd MMMM yyyy')}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-center">
                                                    <div className="inline-flex items-center gap-2 bg-primary/10 px-4 py-1.5 rounded-full font-black text-primary">
                                                        {exam.score} <span className="opacity-30 text-[10px]">/ {exam.totalScore}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-center font-black text-foreground">{percentage}%</TableCell>
                                                <TableCell className="text-center px-4 sm:px-8">
                                                    <Badge variant="outline" className={`rounded-xl px-4 py-1 font-black ${
                                                        percentage >= 85 ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' :
                                                        percentage >= 65 ? 'bg-primary/10 text-blue-600 border-primary/20' :
                                                        'bg-rose-500/10 text-rose-600 border-rose-500/20'
                                                    }`}>
                                                        {percentage >= 50 ? 'ناجح' : 'يحتاج اجتهاد'}
                                                    </Badge>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        ) : (
                            <div className="py-20 text-center text-muted-foreground/60 space-y-4">
                                <Award className="h-12 w-12 mx-auto opacity-20" />
                                <p className="font-black italic">لا توجد نتائج امتحانات مسجلة بعد.</p>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>

            <Card className="border-0 shadow-xl rounded-[3rem] bg-card text-card-foreground overflow-hidden flex flex-col">
                <CardHeader className="p-8 border-b">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-emerald-500/100 text-white rounded-xl shadow-lg">
                            <CalendarCheck className="h-5 w-5" />
                        </div>
                        <CardTitle className="text-xl font-black">سجل الحضور</CardTitle>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="max-h-[350px] overflow-auto">
                        {data.attendance && data.attendance.length > 0 ? (
                            <Table>
                                <TableBody>
                                    {data.attendance.map((record: any) => (
                                        <TableRow key={record.id} className="hover:bg-muted/50/50 transition-colors border-b">
                                            <TableCell className="px-4 py-4 sm:px-4 sm:px-8 sm:py-5">
                                                <span className="font-bold text-foreground/80">
                                                    {safeDateLabel(record.date, 'eeee, d MMMM')}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-center px-4 sm:px-8">
                                                {record.status === 'present' ? (
                                                    <Badge className="bg-emerald-500/100 hover:bg-emerald-500/100 text-white rounded-xl px-4 py-1 border-0">
                                                        <CheckCircle2 className="h-3 w-3 ms-1" /> حاضر
                                                    </Badge>
                                                ) : (
                                                    <Badge className="bg-rose-500/100 hover:bg-rose-500/100 text-white rounded-xl px-4 py-1 border-0">
                                                        <XCircle className="h-3 w-3 ms-1" /> غائب
                                                    </Badge>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <div className="py-20 text-center text-muted-foreground/60">
                                <Clock className="h-10 w-10 mx-auto mb-2 opacity-20" />
                                <p className="font-black italic">لا توجد سجلات حضور.</p>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>

            <Card className="border-0 shadow-xl rounded-[3rem] bg-card text-card-foreground overflow-hidden flex flex-col">
                <CardHeader className="p-8 border-b">
                    <div className="flex items-center gap-3 text-amber-600">
                        <Wallet className="h-5 w-5" />
                        <CardTitle className="text-xl font-black">المدفوعات</CardTitle>
                    </div>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="max-h-[350px] overflow-auto">
                        {data.payments && data.payments.length > 0 ? (
                            <Table>
                                <TableBody>
                                    {data.payments.map((payment: any) => (
                                        <TableRow key={payment.id} className="hover:bg-amber-500/10/30 transition-colors border-b">
                                            <TableCell className="px-4 py-4 sm:px-4 sm:px-8 sm:py-6 font-black text-foreground">
                                                {safeMonthLabel(payment.month)}
                                            </TableCell>
                                            <TableCell className="text-center px-4 sm:px-8">
                                                <div className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-4 py-2 rounded-2xl font-black border border-emerald-500/20 inline-block">
                                                    {payment.amount} ج.م
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <div className="py-20 text-center text-muted-foreground/60">
                                <p className="font-black italic">لا توجد مدفوعات مسجلة.</p>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>

        <div className="text-center pt-16 pb-8 space-y-4">
            <div className="inline-flex items-center gap-2 bg-card text-card-foreground px-6 py-3 rounded-full shadow-sm border border-border">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">مصدر البيانات</span>
                <span className="text-sm font-black text-primary tracking-tighter">{config.appName}</span>
            </div>
            <p className="text-[9px] text-muted-foreground font-medium opacity-60">تم التحديث: {data.lastUpdate ? new Date(data.lastUpdate).toLocaleString('ar-EG') : '...'}</p>
        </div>
      </div>
    </div>
  );
}
