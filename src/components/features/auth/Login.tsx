
"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth, useFirestore } from "@/firebase";
import { useAppConfig } from "@/hooks/use-app-config";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ShieldCheck, Mail, ArrowRight, QrCode, BarChart3, Wallet, Sparkles, Lock, MailCheck, Link2 } from "lucide-react";
import { ModeToggle } from "@/components/layout/ModeToggle";
import { signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import { completeEmailSignInLink, emailLinkErrorMessage, isEmailSignInLink, sendEmailSignInLink, storedEmailLinkEmail } from "@/lib/email-link-auth";
import { notifyPlatformEvent } from '@/lib/telegram-events';

const formSchema = z.object({
  email: z.string().email("الرجاء إدخال بريد إلكتروني صالح."),
});

export default function Login() {
  const auth = useAuth();
  const firestore = useFirestore();
  const router = useRouter();
  const { config } = useAppConfig();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [linkSentTo, setLinkSentTo] = useState("");
  const [isCompletingLink, setIsCompletingLink] = useState(false);
  const [needsEmailForLink, setNeedsEmailForLink] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const completingRef = useRef(false);
  const linkHrefRef = useRef("");

  // عدّاد تهدئة بعد إرسال رابط الدخول (حماية من الإزعاج وإعادة الإرسال).
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown > 0]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
    },
  });

  const completeLink = async (email: string) => {
    if (completingRef.current) return;
    completingRef.current = true;
    setIsCompletingLink(true);
    try {
      const { createdProfile, linkedEmail } = await completeEmailSignInLink(
        auth,
        firestore,
        email,
        linkHrefRef.current || window.location.href,
      );
      notifyPlatformEvent(createdProfile ? 'signup' : 'login');
      toast({
        title: linkedEmail ? "تم ربط البريد بحسابك" : createdProfile ? "تم إنشاء الحساب بنجاح" : "تم تسجيل الدخول بنجاح",
        description: `مرحباً بك في نظام ${config.appName}.`,
      });
      router.replace('/dashboard');
    } catch (error: any) {
      completingRef.current = false;
      setIsCompletingLink(false);
      toast({
        variant: "destructive",
        title: "تعذّر إكمال الدخول من الرابط",
        description: emailLinkErrorMessage(error, "اطلب رابط دخول جديد وحاول تاني."),
      });
    }
  };

  // لما المستخدم يضغط رابط البريد ويرجع هنا، الدخول بيكمل تلقائياً.
  useEffect(() => {
    if (!isEmailSignInLink(auth, window.location.href)) return;
    // نمسك الرابط وبعدين نمسح كود الدخول من شريط العنوان والتاريخ،
    // عشان ما يتسربش في لقطة شاشة أو مشاركة أو Referer.
    linkHrefRef.current = window.location.href;
    window.history.replaceState(null, "", "/login");
    const savedEmail = storedEmailLinkEmail();
    if (savedEmail) {
      form.setValue("email", savedEmail);
      void completeLink(savedEmail);
    } else {
      // فتح الرابط من جهاز تاني: لازم يكتب نفس البريد للتأكيد.
      setNeedsEmailForLink(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth]);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (needsEmailForLink) {
      await completeLink(values.email);
      return;
    }
    setIsLoading(true);
    try {
      await sendEmailSignInLink(auth, values.email);
      setCooldown(60);
      setLinkSentTo(values.email.trim().toLowerCase());
      toast({
        title: "اتبعت رابط الدخول لبريدك",
        description: "افتح البريد واضغط الرابط، وهتدخل على طول من غير كلمة مرور.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "تعذّر إرسال رابط الدخول",
        description: emailLinkErrorMessage(error, "اتأكد من البريد وحاول تاني."),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    const provider = new GoogleAuthProvider();
    // اختيار الحساب كل مرة: حماية على الأجهزة المشتركة من الدخول بحساب غيرك.
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      await signInWithPopup(auth, provider);
      notifyPlatformEvent('google_login');
      toast({
        title: "تم تسجيل الدخول بنجاح",
        description: `مرحباً بك في نظام ${config.appName} عبر حساب جوجل.`,
      });
      router.push('/dashboard');
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "فشل تسجيل الدخول بجوجل",
        description: "تم إلغاء العملية أو حدث خطأ في الاتصال.",
      });
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const features = [
    { icon: QrCode, title: "حضور بـ QR", desc: "تسجيل حضور الطلاب في ثوانٍ" },
    { icon: BarChart3, title: "تقارير لحظية", desc: "غياب ودرجات ومدفوعات في مكان واحد" },
    { icon: Wallet, title: "محفظة ودفع", desc: "مصاريف الشهر توصل لحسابك مباشرة" },
    { icon: Sparkles, title: "مساعد ذكي", desc: "تحليل طالب ورسائل أولياء أمور بالذكاء الاصطناعي" },
  ];

  return (
    <div dir="rtl" className="min-h-screen grid lg:grid-cols-[1.1fr_1fr] bg-background text-foreground">
      {/* اللوحة البصرية */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden p-12 text-white bg-gradient-to-bl from-[#0a1f44] via-[#0d2b5c] to-[#123a7a]">
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-sky-400/20 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 w-[28rem] h-[28rem] rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)", backgroundSize: "26px 26px" }} />
        <div className="relative flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center backdrop-blur">
            <ShieldCheck className="h-6 w-6 text-sky-300" />
          </div>
          <div>
            <p className="font-black text-xl leading-none">{config.appName}</p>
            <p className="text-white/50 text-xs font-bold mt-1">إدارة ذكية لمستقبل تعليمي أفضل</p>
          </div>
        </div>
        <div className="relative space-y-8">
          <h1 className="text-5xl font-black leading-[1.15] tracking-tight">
            يومك الدراسي كله<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-l from-sky-300 to-indigo-300">في لوحة واحدة</span>
          </h1>
          <div className="grid grid-cols-2 gap-4">
            {features.map((f) => (
              <div key={f.title} className="rounded-3xl bg-white/[0.06] border border-white/10 backdrop-blur p-5 hover:bg-white/[0.1] transition-colors">
                <f.icon className="h-6 w-6 text-sky-300 mb-3" />
                <p className="font-black">{f.title}</p>
                <p className="text-white/50 text-xs font-bold mt-1 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-white/40 text-xs font-bold flex items-center gap-2">
          <Lock className="h-3.5 w-3.5" /> اتصال آمن ومشفّر — بيانات طلابك في أمان
        </p>
      </aside>

      {/* نموذج الدخول */}
      <main className="relative flex items-center justify-center p-4 sm:p-8 overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-sky-500/10 blur-3xl dark:bg-sky-400/10" />
        <div className="absolute top-5 inset-x-5 flex items-center justify-between z-10">
          <Button asChild variant="outline" className="h-11 rounded-full px-5 font-black text-xs bg-card/80 backdrop-blur shadow-sm"><Link href="/">العودة للرئيسية</Link></Button>
          <ModeToggle />
        </div>

        <div className="relative w-full max-w-md animate-in fade-in slide-in-from-bottom-8 duration-700">
          <div className="lg:hidden flex flex-col items-center text-center mb-8">
            <div className="w-16 h-16 rounded-[1.4rem] bg-gradient-to-bl from-[#0d2b5c] to-[#1d4ed8] flex items-center justify-center shadow-xl shadow-blue-900/25 mb-4">
              <ShieldCheck className="h-8 w-8 text-sky-300" />
            </div>
            <p className="font-black text-2xl">{config.appName}</p>
            <p className="text-muted-foreground text-xs font-bold mt-1">إدارة ذكية لمستقبل تعليمي أفضل</p>
          </div>

          <Card className="rounded-[2rem] border shadow-2xl shadow-slate-900/10 dark:shadow-black/40 overflow-hidden">
            <div className="h-1.5 bg-gradient-to-l from-sky-400 via-blue-600 to-indigo-600" />
            <CardHeader className="text-center space-y-2 pt-8">
              <CardTitle className="text-3xl font-black tracking-tight">دخول المعلمين</CardTitle>
              <CardDescription className="font-bold">اكتب بريدك بس، وهنبعتلك رابط دخول من غير كلمة مرور</CardDescription>
            </CardHeader>
            <CardContent className="px-6 sm:px-8 pb-8">
              <div className="mb-6 grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1" role="tablist" aria-label="التنقل بين الدخول وإنشاء الحساب">
                <Button type="button" aria-current="page" className="h-12 rounded-xl font-black shadow-sm">تسجيل الدخول</Button>
                <Button asChild variant="ghost" className="h-12 rounded-xl font-black text-muted-foreground hover:bg-background hover:text-foreground"><Link href="/signup">إنشاء حساب</Link></Button>
              </div>
              {needsEmailForLink && (
                <div className="mb-5 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm font-bold leading-relaxed text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
                  وصلت من رابط البريد. اكتب نفس البريد اللي وصلك عليه الرابط عشان نكمّل الدخول بأمان.
                </div>
              )}
              {linkSentTo && !needsEmailForLink && (
                <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold leading-relaxed text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
                  اتبعت رابط الدخول إلى <span dir="ltr" className="font-black">{linkSentTo}</span>. افتح بريدك واضغط الرابط، وهتدخل من غير كلمة مرور. لو مش ظاهر، بص في الرسائل غير المرغوبة.
                </div>
              )}
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                  <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-black text-xs">البريد الإلكتروني</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input type="email" autoComplete="email" placeholder="name@example.com" className="pr-11 rounded-2xl h-14 bg-muted/50 focus:bg-background transition-colors" {...field} />
                        </div>
                      </FormControl>
                      <FormMessage className="text-xs font-bold" />
                    </FormItem>
                  )} />
                  <Button type="submit" disabled={isLoading || isCompletingLink || (cooldown > 0 && !needsEmailForLink)} className="w-full h-14 rounded-2xl font-black gap-2 text-base bg-gradient-to-l from-blue-700 to-indigo-600 hover:from-blue-600 hover:to-indigo-500 shadow-lg shadow-blue-600/25 transition-all active:scale-[0.98]">
                    {isLoading || isCompletingLink ? <Loader2 className="h-5 w-5 animate-spin" /> : needsEmailForLink ? <Link2 className="h-5 w-5" /> : <MailCheck className="h-5 w-5" />}
                    {isCompletingLink ? "جاري إكمال الدخول…" : needsEmailForLink ? "تأكيد البريد وإكمال الدخول" : cooldown > 0 ? `استنى ${cooldown} ثانية قبل طلب رابط جديد` : "ابعت رابط الدخول لبريدي"}
                  </Button>
                </form>
              </Form>

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
                <div className="relative flex justify-center text-[11px] font-black">
                  <span className="bg-card px-4 text-muted-foreground">أو عبر</span>
                </div>
              </div>

              <Button variant="outline" onClick={handleGoogleSignIn} disabled={isGoogleLoading} className="w-full h-14 rounded-2xl font-bold gap-3 hover:bg-muted transition-all active:scale-[0.98]">
                {isGoogleLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : (
                  <svg className="h-5 w-5" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 12-4.53z"/></svg>
                )}
                حساب جوجل الموحد
              </Button>

              <div className="mt-8 border-t pt-6 text-center">
                <p className="mb-3 text-sm font-bold text-muted-foreground">ليس لديك حساب معلم حتى الآن؟</p>
                <Button asChild variant="outline" className="h-14 w-full rounded-2xl border-2 font-black gap-2 hover:border-primary hover:bg-primary/5 active:scale-[0.98]">
                  <Link href="/signup">إنشاء حساب جديد مجاناً<ArrowRight className="h-4 w-4 rotate-180" /></Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
