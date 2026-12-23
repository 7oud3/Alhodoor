
"use client";

import { useState } from "react";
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
import { useAuth } from "@/firebase";
import { useAppConfig } from "@/hooks/use-app-config";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";
import { Mail, Loader2, ShieldCheck, QrCode, BarChart3, Wallet, Sparkles, Lock, CheckCircle2 } from "lucide-react";
import { sendPasswordResetEmail } from "firebase/auth";
import { ModeToggle } from "@/components/layout/ModeToggle";

const formSchema = z.object({
  email: z.string().email("الرجاء إدخال بريد إلكتروني صالح."),
});

export default function ForgotPassword() {
  const auth = useAuth();
  const { config } = useAppConfig();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsLoading(true);
    try {
      await sendPasswordResetEmail(auth, values.email);
      setIsSent(true);
      toast({
        title: "تم إرسال الرابط",
        description: "تفقد بريدك الإلكتروني للحصول على رابط إعادة تعيين كلمة المرور.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "خطأ",
        description: error.message || "فشل إرسال البريد الإلكتروني. يرجى المحاولة مرة أخرى.",
      });
    } finally {
      setIsLoading(false);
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
            نسيت كلمة المرور؟<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-l from-sky-300 to-indigo-300">رجوعك سهل وسريع</span>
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

      <main className="relative flex items-center justify-center p-4 sm:p-8 overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-sky-500/10 blur-3xl dark:bg-sky-400/10" />
        <div className="absolute top-5 inset-x-5 flex items-center justify-between z-10">
          <Link href="/" className="text-muted-foreground hover:text-foreground font-black text-xs tracking-wide transition-colors">العودة للرئيسية</Link>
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
              <CardTitle className="text-3xl font-black tracking-tight">إعادة تعيين كلمة المرور</CardTitle>
              <CardDescription className="font-bold">
                أدخل بريدك الإلكتروني وسنرسل لك رابطًا لإعادة تعيين كلمة مرورك في {config.appName}.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-6 sm:px-8 pb-8">
              {isSent ? (
                <div className="text-center space-y-4">
                  <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" />
                  <p className="font-bold">تم إرسال رابط إعادة التعيين بنجاح. يرجى التحقق من صندوق الوارد الخاص بك.</p>
                  <Button asChild className="h-14 w-full rounded-2xl font-black bg-gradient-to-l from-blue-700 to-indigo-600 shadow-lg shadow-blue-600/25">
                    <Link href="/login">العودة لتسجيل الدخول</Link>
                  </Button>
                </div>
              ) : (
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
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
                      )}
                    />
                    <Button type="submit" disabled={isLoading} className="w-full h-14 rounded-2xl font-black gap-2 text-base bg-gradient-to-l from-blue-700 to-indigo-600 hover:from-blue-600 hover:to-indigo-500 shadow-lg shadow-blue-600/25 transition-all active:scale-[0.98]">
                      {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mail className="h-5 w-5" />}
                      إرسال رابط إعادة التعيين
                    </Button>
                  </form>
                </Form>
              )}
              {!isSent && (
                <div className="mt-8 text-center text-sm font-bold border-t pt-6">
                  <span className="text-muted-foreground">تذكرت كلمة المرور؟ </span>
                  <Link href="/login" className="text-primary hover:underline">تسجيل الدخول</Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
