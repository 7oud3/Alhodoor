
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
import { useAuth, useFirestore } from "@/firebase";
import { useAppConfig } from "@/hooks/use-app-config";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { UserPlus, Loader2, User, Eye, EyeOff, Mail as MailIcon, Image as ImageIcon, UploadCloud, CheckCircle2, ArrowRight, Phone, Wallet } from "lucide-react";
import Image from "next/image";
import { ModeToggle } from "@/components/layout/ModeToggle";
import { createUserWithEmailAndPassword, updateProfile, signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { uploadImage, deleteImage, workerErrorMessage } from "@/lib/worker";
import { notifyPlatformEvent } from '@/lib/telegram-events';
import { ShieldCheck, QrCode, BarChart3, Sparkles, Lock } from "lucide-react";

const formSchema = z.object({
  displayName: z.string().min(3, "الاسم يجب أن يكون 3 أحرف على الأقل."),
  email: z.string().email("الرجاء إدخال بريد إلكتروني صالح."),
  password: z.string().min(6, "يجب أن تكون كلمة المرور 6 أحرف على الأقل."),
  photoURL: z.string().url("يجب رفع صورة شخصية لإكمال التسجيل.").min(1, "الصورة الشخصية مطلوبة."),
  countryCode: z.string().min(1, "مطلوب"),
  phone: z.string().min(8, "رقم الهاتف إلزامي وغير صحيح."),
  paymentTiming: z.enum(['start', 'mid', 'end'], { required_error: "يرجى اختيار توقيت الدفع" }),
});

export default function SignUp() {
  const auth = useAuth();
  const firestore = useFirestore();
  const router = useRouter();
  const { config } = useAppConfig();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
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
      password: "",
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

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, values.email, values.password);
      const fullPhone = `+${values.countryCode}${values.phone.replace(/\D/g, '')}`;
      
      await updateProfile(userCredential.user, {
        displayName: values.displayName,
        photoURL: values.photoURL
      });

      await setDoc(doc(firestore, 'users', userCredential.user.uid), {
          uid: userCredential.user.uid,
          email: values.email,
          displayName: values.displayName,
          photoURL: values.photoURL,
          phone: fullPhone,
          paymentTiming: values.paymentTiming,
          createdAt: serverTimestamp(),
          lastLogin: serverTimestamp(),
      });

      notifyPlatformEvent('signup', `الاسم: ${values.displayName}`);
      signupDoneRef.current = true;
      toast({
        title: "تم إنشاء الحساب بنجاح",
        description: `مرحباً بك في نظام ${config.appName}.`,
      });
      router.push('/dashboard');
    } catch (error: any) {
      console.error(error);
      toast({
        variant: "destructive",
        title: "خطأ في التسجيل",
        description: error.code === 'auth/email-already-in-use' ? "هذا البريد مسجل مسبقاً." : "فشل إنشاء الحساب.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setIsGoogleLoading(true);
    const provider = new GoogleAuthProvider();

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
              أنشئ حسابك لتبدأ إدارة فصولك بذكاء
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-6 px-8 pb-10">
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1" role="tablist" aria-label="التنقل بين الدخول وإنشاء الحساب">
            <Button asChild variant="ghost" className="h-12 rounded-xl font-black text-muted-foreground hover:bg-background hover:text-foreground"><Link href="/login">تسجيل الدخول</Link></Button>
            <Button type="button" aria-current="page" className="h-12 rounded-xl font-black shadow-sm">إنشاء حساب</Button>
          </div>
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
                    <FormLabel className="font-black text-[10px] uppercase tracking-widest text-muted-foreground px-1">الصورة الشخصية</FormLabel>
                    <FormControl>
                      <div className="flex gap-2">
                        <div className="relative flex-grow">
                            <ImageIcon className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                            <Input
                                placeholder="ارفع صورتك..."
                                className="pr-12 rounded-2xl h-14 bg-muted/50 border-border placeholder:text-muted-foreground/60 focus:bg-muted text-[10px] font-mono transition-all"
                                {...field}
                                readOnly
                            />
                        </div>
                        <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleFileUpload} />
                        <Button 
                            type="button" 
                            variant="outline" 
                            className={`h-14 rounded-2xl border-dashed border-border bg-muted/50 hover:bg-muted gap-2 transition-all ${form.getValues('photoURL') ? 'border-emerald-500/50 text-emerald-400' : ''}`}
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploading}
                        >
                            {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
                            {form.getValues('photoURL') ? 'تم الرفع' : 'رفع'}
                        </Button>
                      </div>
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="font-black text-[10px] uppercase tracking-widest text-muted-foreground px-1">كلمة المرور</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type={showPassword ? "text" : "password"}
                          placeholder="••••••••"
                          className="pl-12 rounded-2xl h-14 bg-muted/50 border-border placeholder:text-muted-foreground/60 focus:bg-muted transition-all"
                          {...field}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </FormControl>
                  </FormItem>
                )}
              />

              <Button type="submit" className="w-full h-16 rounded-[1.5rem] font-black gap-3 text-lg shadow-2xl shadow-primary/20 bg-primary hover:bg-indigo-600 transition-all active:scale-[0.98] mt-4" disabled={isLoading}>
                {isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : <CheckCircle2 className="h-6 w-6" />}
                إتمام التسجيل والدخول
              </Button>
            </form>
          </Form>
          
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
