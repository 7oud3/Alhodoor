
"use client";

import { useState, useRef, useEffect } from "react";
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
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { UserPlus, Loader2, User, Mail as MailIcon, Image as ImageIcon, UploadCloud, ArrowRight, Phone, Wallet, MailCheck } from "lucide-react";
import Image from "next/image";
import { ModeToggle } from "@/components/layout/ModeToggle";
import { signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import { emailLinkErrorMessage, sendEmailSignInLink } from "@/lib/email-link-auth";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { uploadImage, deleteImage, workerErrorMessage } from "@/lib/worker";
import { notifyPlatformEvent } from '@/lib/telegram-events';
import { ShieldCheck, QrCode, BarChart3, Sparkles, Lock } from "lucide-react";

const formSchema = z.object({
  displayName: z.string().trim().min(3, "الاسم يجب أن يكون 3 أحرف على الأقل.").max(80, "الاسم طويل جداً."),
  email: z.string().trim().toLowerCase().max(254, "البريد طويل جداً.").email("الرجاء إدخال بريد إلكتروني صالح."),
  photoURL: z.string().trim().min(1, "الصورة الشخصية مطلوبة: حط رابط صورتك أو ارفعها.").max(1000, "رابط الصورة طويل جداً.").url("حط رابط صورة صحيح أو ارفع صورتك.").refine((value) => value.startsWith("https://") || value.startsWith("http://"), "رابط الصورة لازم يبدأ بـ https:// أو http://"),
  countryCode: z.string().min(1, "مطلوب"),
  phone: z.string().regex(/^[\d\s]{8,15}$/, "رقم الهاتف إلزامي وغير صحيح."),
  paymentTiming: z.enum(['start', 'mid', 'end'], { required_error: "يرجى اختيار توقيت الدفع" }),
});

export default function SignUp() {
  const auth = useAuth();
  const router = useRouter();
  const { config } = useAppConfig();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [linkSentTo, setLinkSentTo] = useState("");
  const [cooldown, setCooldown] = useState(0);

  // عدّاد تهدئة بعد إرسال رابط التسجيل (حماية من الإزعاج وإعادة الإرسال).
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown > 0]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadedPhotoRef = useRef("");
  const signupDoneRef = useRef(false);

  // لو رفع صورة وطلع من غير ما يكمّل التسجيل، الصورة تتمسح من السيرفر.
  useEffect(() => {
    const cleanup = () => {
      if (uploadedPhotoRef.current && !signupDoneRef.current) deleteImage(uploadedPhotoRef.current);
    };
    window.addEventListener("beforeunload", cleanup);
    return () => { window.removeEventListener("beforeunload", cleanup); cleanup(); };
  }, []);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      displayName: "",
      email: "",
      photoURL: "",
      countryCode: "20",
      phone: "",
      paymentTiming: 'start',
    },
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      // رفع الصور عبر Worker الحضور فقط (بوابة ملفات محمود)، مش الخدمة القديمة.
      const url = await uploadImage({ file, uid: `signup-${Date.now()}` });
      if (uploadedPhotoRef.current) deleteImage(uploadedPhotoRef.current);
      uploadedPhotoRef.current = url;
      form.setValue('photoURL', url, { shouldValidate: true });
      toast({ title: "تم رفع الصورة بنجاح" });
    } catch (err) {
      toast({ variant: "destructive", title: "فشل الرفع", description: workerErrorMessage(err, "حاول مرة أخرى.") });
    } finally {
      setIsUploading(false);
    }
  };

  // الصورة الشخصية: يقدر يحط رابط صورته الخاص أو يرفعها من جهازه.
  // لو كان رفع صورة وبعدين كتب رابط تاني، الصورة المرفوعة تتمسح من السيرفر.
  const handlePhotoUrlChange = (value: string, onChange: (value: string) => void) => {
    if (uploadedPhotoRef.current && value.trim() !== uploadedPhotoRef.current) {
      deleteImage(uploadedPhotoRef.current);
      uploadedPhotoRef.current = "";
    }
    onChange(value);
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsLoading(true);
    try {
      const fullPhone = `+${values.countryCode}${values.phone.replace(/\D/g, '')}`;
      // التسجيل بالبريد بس: بنبعت رابط دخول، وبيانات التسجيل بتتحفظ
      // وبتتطبق على الحساب أول ما يضغط الرابط ويكمل الدخول.
      await sendEmailSignInLink(auth, values.email, {
        displayName: values.displayName,
        email: values.email,
        photoURL: values.photoURL,
        phone: fullPhone,
        paymentTiming: values.paymentTiming,
      });
      signupDoneRef.current = true;
      setCooldown(60);
      setLinkSentTo(values.email.trim().toLowerCase());
      notifyPlatformEvent('signup_link_sent', `الاسم: ${values.displayName}`);
      toast({
        title: "اتبعت رابط إكمال التسجيل لبريدك",
        description: "افتح البريد واضغط الرابط، وحسابك هيتفعّل ويدخل على طول من غير كلمة مرور.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "تعذّر إرسال رابط التسجيل",
        description: emailLinkErrorMessage(error, "اتأكد من البريد وحاول تاني."),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setIsGoogleLoading(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      await signInWithPopup(auth, provider);
      notifyPlatformEvent('signup', 'تسجيل عبر جوجل');
      toast({
        title: "تم التسجيل بنجاح",
        description: `مرحباً بك في نظام ${config.appName} عبر جوجل.`,
      });
      router.push('/dashboard');
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "فشل التسجيل",
        description: "حدث خطأ أثناء المحاولة.",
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
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden p-12 text-white bg-gradient-to-bl from-[#0a1f44] via-[#0d2b5c] to-[#123a7a]">
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-sky-400/20 blur-3xl" />
        <div className="absolute -bottom-40 -right-24 w-[28rem] h-[28rem] rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)", backgroundSize: "26px 26px" }} />
        <div className="relative flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-muted border border-white/20 flex items-center justify-center backdrop-blur">
            <ShieldCheck className="h-6 w-6 text-sky-300" />
          </div>
          <div>
            <p className="font-black text-xl leading-none">{config.appName}</p>
            <p className="text-white/50 text-xs font-bold mt-1">إدارة ذكية لمستقبل تعليمي أفضل</p>
          </div>
        </div>
        <div className="relative space-y-8">
          <h1 className="text-5xl font-black leading-[1.15] tracking-tight">
            ابدأ يومك الدراسي<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-l from-sky-300 to-indigo-300">بكل المميزات مجاناً</span>
          </h1>
          <div className="grid grid-cols-2 gap-4">
            {features.map((f) => (
              <div key={f.title} className="rounded-3xl bg-white/[0.06] border border-border backdrop-blur p-5 hover:bg-white/[0.1] transition-colors">
                <f.icon className="h-6 w-6 text-sky-300 mb-3" />
                <p className="font-black">{f.title}</p>
                <p className="text-white/50 text-xs font-bold mt-1 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-muted-foreground text-xs font-bold flex items-center gap-2">
          <Lock className="h-3.5 w-3.5" /> اتصال آمن ومشفّر — بيانات طلابك في أمان
        </p>
      </aside>

      <main className="relative flex items-center justify-center p-4 sm:p-8 overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-sky-500/10 blur-3xl dark:bg-sky-400/10" />
        <div className="absolute top-5 inset-x-5 flex items-center justify-between z-10">
          <Button asChild variant="outline" className="h-11 rounded-full px-5 font-black text-xs bg-card/80 backdrop-blur shadow-sm"><Link href="/">العودة للرئيسية</Link></Button>
          <ModeToggle />
        </div>
      <Card className="relative w-full max-w-lg mx-auto rounded-[2rem] border shadow-2xl shadow-slate-900/10 dark:shadow-black/40 overflow-hidden animate-in fade-in slide-in-from-bottom-8 duration-700">
        <div className="h-1.5 bg-gradient-to-l from-sky-400 via-blue-600 to-indigo-600" />
        <CardHeader className="text-center pb-2 pt-10 space-y-4">
          <div className="w-24 h-24 bg-primary/10 rounded-[2.5rem] flex items-center justify-center mx-auto mb-2 border border-border shadow-inner group hover:rotate-6 transition-all duration-500">
             <UserPlus className="h-10 w-10 text-primary" />
          </div>
          <div>
            <CardTitle className="text-4xl font-black tracking-tighter">انضم للمنظومة</CardTitle>
            <CardDescription className="text-muted-foreground font-bold mt-2">
              سجّل ببريدك بس، من غير كلمة مرور — هنبعتلك رابط تكمل بيه
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-6 px-8 pb-10">
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1" role="tablist" aria-label="التنقل بين الدخول وإنشاء الحساب">
            <Button asChild variant="ghost" className="h-12 rounded-xl font-black text-muted-foreground hover:bg-background hover:text-foreground"><Link href="/login">تسجيل الدخول</Link></Button>
            <Button type="button" aria-current="page" className="h-12 rounded-xl font-black shadow-sm">إنشاء حساب</Button>
          </div>
          {linkSentTo && (
            <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold leading-relaxed text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
              اتبعت رابط إكمال التسجيل إلى <span dir="ltr" className="font-black">{linkSentTo}</span>. افتح بريدك واضغط الرابط عشان حسابك يتفعّل. لو مش ظاهر، بص في الرسائل غير المرغوبة.
            </div>
          )}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="displayName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-black text-[10px] uppercase tracking-widest text-muted-foreground px-1">الاسم الكامل</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <User className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                            <Input
                              placeholder="أحمد محمد..."
                              className="pr-12 rounded-2xl h-14 bg-muted/50 border-border placeholder:text-muted-foreground/60 focus:bg-muted transition-all"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage className="text-[10px] font-bold" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-black text-[10px] uppercase tracking-widest text-muted-foreground px-1">البريد الإلكتروني</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <MailIcon className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                            <Input
                              type="email"
                              placeholder="name@mail.com"
                              className="pr-12 rounded-2xl h-14 bg-muted/50 border-border placeholder:text-muted-foreground/60 focus:bg-muted font-mono transition-all"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage className="text-[10px] font-bold" />
                      </FormItem>
                    )}
                  />
              </div>

              <div className="grid grid-cols-3 gap-2">
                    <FormField
                      control={form.control}
                      name="countryCode"
                      render={({ field }) => (
                        <FormItem className="col-span-1">
                          <FormLabel className="font-black text-[10px] uppercase tracking-widest text-muted-foreground px-1">الرمز</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger className="rounded-2xl h-14 bg-muted/50 border-border font-mono">
                                <SelectValue placeholder="+20" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent className="font-mono rounded-xl">
                              <SelectItem value="20">+20 (مصر)</SelectItem>
                              <SelectItem value="966">+966</SelectItem>
                              <SelectItem value="971">+971</SelectItem>
                              <SelectItem value="965">+965</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem className="col-span-2">
                          <FormLabel className="font-black text-[10px] uppercase tracking-widest text-muted-foreground px-1">رقم الهاتف (إلزامي)</FormLabel>
                          <FormControl>
                            <div className="relative">
                               <Phone className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                               <Input placeholder="112147..." className="pr-12 rounded-2xl h-14 bg-muted/50 border-border text-white focus:bg-muted font-mono" {...field} />
                            </div>
                          </FormControl>
                          <FormMessage className="text-[10px] font-bold" />
                        </FormItem>
                      )}
                    />
                  </div>

              <FormField
                control={form.control}
                name="paymentTiming"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel className="font-black text-[10px] uppercase tracking-widest text-muted-foreground px-1 flex items-center gap-2">
                        <Wallet className="h-3 w-3" /> موعد تحصيل الرسوم
                    </FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="grid grid-cols-3 gap-2"
                      >
                        <div className={cn("flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all cursor-pointer", field.value === 'start' ? 'border-primary bg-primary/10' : 'border-border bg-muted/50 hover:bg-muted')}>
                           <RadioGroupItem value="start" id="r-start" className="sr-only" />
                           <Label htmlFor="r-start" className="text-[10px] font-black cursor-pointer">أول 5 أيام</Label>
                        </div>
                        <div className={cn("flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all cursor-pointer", field.value === 'mid' ? 'border-primary bg-primary/10' : 'border-border bg-muted/50 hover:bg-muted')}>
                           <RadioGroupItem value="mid" id="r-mid" className="sr-only" />
                           <Label htmlFor="r-mid" className="text-[10px] font-black cursor-pointer">منتصف الشهر</Label>
                        </div>
                        <div className={cn("flex flex-col items-center gap-2 p-3 rounded-2xl border transition-all cursor-pointer", field.value === 'end' ? 'border-primary bg-primary/10' : 'border-border bg-muted/50 hover:bg-muted')}>
                           <RadioGroupItem value="end" id="r-end" className="sr-only" />
                           <Label htmlFor="r-end" className="text-[10px] font-black cursor-pointer">آخر الشهر</Label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="photoURL"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-black text-[10px] uppercase tracking-widest text-muted-foreground px-1">الصورة الشخصية — رابط أو رفع</FormLabel>
                    <FormControl>
                      <div className="flex items-center gap-2">
                        {field.value?.startsWith("http") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={field.value}
                            alt="معاينة الصورة الشخصية"
                            className="h-14 w-14 shrink-0 rounded-2xl border border-border object-cover bg-muted"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                            onLoad={(e) => { (e.target as HTMLImageElement).style.display = ""; }}
                          />
                        ) : null}
                        <div className="relative flex-grow">
                            <ImageIcon className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                            <Input
                                type="url"
                                dir="ltr"
                                placeholder="https://... رابط صورتك أو ارفعها"
                                className="pr-12 rounded-2xl h-14 bg-muted/50 border-border placeholder:text-muted-foreground/60 focus:bg-muted text-[11px] font-mono transition-all"
                                {...field}
                                onChange={(e) => handlePhotoUrlChange(e.target.value, field.onChange)}
                            />
                        </div>
                        <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleFileUpload} />
                        <Button
                            type="button"
                            variant="outline"
                            className={`h-14 shrink-0 rounded-2xl border-dashed border-border bg-muted/50 hover:bg-muted gap-2 transition-all ${field.value ? 'border-emerald-500/50 text-emerald-500' : ''}`}
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploading}
                        >
                            {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
                            {field.value ? 'تغيير' : 'رفع'}
                        </Button>
                      </div>
                    </FormControl>
                    <p className="px-1 text-[11px] font-bold text-muted-foreground">حط رابط صورة جاهز عندك، أو اضغط «رفع» واختارها من جهازك.</p>
                    <FormMessage className="text-[10px] font-bold" />
                  </FormItem>
                )}
              />

              <Button type="submit" className="w-full h-16 rounded-[1.5rem] font-black gap-3 text-lg shadow-2xl shadow-primary/20 bg-primary hover:bg-indigo-600 transition-all active:scale-[0.98] mt-4" disabled={isLoading || cooldown > 0}>
                {isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : <MailCheck className="h-6 w-6" />}
                {cooldown > 0 ? `استنى ${cooldown} ثانية قبل طلب رابط جديد` : "ابعت رابط إكمال التسجيل لبريدي"}
              </Button>
            </form>
          </Form>
          
          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
            <div className="relative flex justify-center text-[11px] font-black">
              <span className="bg-card px-4 text-muted-foreground">أو عبر</span>
            </div>
          </div>
          <Button variant="outline" onClick={handleGoogleSignUp} disabled={isGoogleLoading} className="w-full h-14 rounded-2xl font-bold gap-3 hover:bg-muted transition-all active:scale-[0.98]">
            {isGoogleLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : (
              <svg className="h-5 w-5" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 12-4.53z"/></svg>
            )}
            التسجيل بحساب جوجل
          </Button>

          <div className="mt-10 border-t border-border pt-8 text-center">
            <p className="mb-3 text-sm font-bold text-muted-foreground">لديك حساب بالفعل؟</p>
            <Button asChild variant="outline" className="h-14 w-full rounded-2xl border-2 font-black gap-2 hover:border-primary hover:bg-primary/5 active:scale-[0.98]">
              <Link href="/login">تسجيل الدخول لحسابك<ArrowRight className="h-4 w-4 rotate-180" /></Link>
            </Button>
          </div>
        </CardContent>
      </Card>
      </main>
    </div>
  );
}
