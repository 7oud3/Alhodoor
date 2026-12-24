
'use client';

import { useUser, useAuth, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { uploadImage } from '@/lib/worker';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { 
  Loader2, 
  Save, 
  Copy, 
  User as UserIcon, 
  LogOut, 
  Trash2, 
  AlertTriangle, 
  Clock, 
  Fingerprint, 
  BadgeCheck, 
  ShieldCheck, 
  CheckCircle2, 
  UploadCloud,
  Mail,
  Link as LinkIcon,
  Unlink,
  Phone
} from 'lucide-react';
import {
  updateProfile,
  signOut,
  GoogleAuthProvider,
  linkWithPopup,
  unlink,
  reauthenticateWithPopup,
} from 'firebase/auth';
import { emailLinkErrorMessage, sendEmailLinkForAccountLinking } from '@/lib/email-link-auth';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useState, useRef, useEffect } from 'react';
import { doc, setDoc, serverTimestamp, collection, getDocs, updateDoc } from 'firebase/firestore';
import { notifyPlatformEvent } from '@/lib/telegram-events';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const profileFormSchema = z.object({
  displayName: z.string().min(2, 'الاسم مطلوب.'),
  photoURL: z.string().url('الرجاء إدخل رابط صالح (يبدأ بـ http).').optional().or(z.string().length(0)),
  phone: z.string().min(8, 'رقم الهاتف غير صحيح.'),
  countryCode: z.string().min(1, 'مطلوب'),
});

const DELETION_REASONS = [
  "أواجه مشاكل تقنية في التطبيق",
  "التطبيق لا يلبي احتياجاتي التعليمية",
  "أريد إنشاء حساب جديد ببيانات مختلفة",
  "لدي مخاوف تتعلق بالخصوصية والأمان",
  "أسباب أخرى لم تذكر"
];

export default function AccountManagement() {
  const { user, isUserLoading, reloadUser } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();
  
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingEmailLink, setIsSendingEmailLink] = useState(false);
  const [emailLinkSent, setEmailLinkSent] = useState(false);
  const [emailLinkSentTo, setEmailLinkSentTo] = useState('');
  const [linkEmail, setLinkEmail] = useState('');
  const [linkGoogleEmail, setLinkGoogleEmail] = useState('');
  const [providersVersion, setProvidersVersion] = useState(0);
  const [isRequestingDeletion, setIsRequestingDeletion] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isLinking, setIsLinking] = useState<string | null>(null);
  const [unlinkTarget, setUnlinkTarget] = useState<string | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>(DELETION_REASONS[0]);
  const [copied, setCopied] = useState(false);
  const [customReason, setCustomReason] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const userRef = useMemoFirebase(() => user ? doc(firestore, 'users', user.uid) : null, [user, firestore]);
  const { data: userProfile } = useDoc<any>(userRef);

  const form = useForm<z.infer<typeof profileFormSchema>>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      displayName: '',
      photoURL: '',
      phone: '',
      countryCode: '20'
    }
  });

  useEffect(() => {
    if (userProfile) {
        const fullPhone = userProfile.phone || '';
        let code = '20';
        let number = fullPhone;
        
        if (fullPhone.startsWith('+')) {
            if (fullPhone.startsWith('+20')) { code = '20'; number = fullPhone.replace('+20', ''); }
            else if (fullPhone.startsWith('+966')) { code = '966'; number = fullPhone.replace('+966', ''); }
            else if (fullPhone.startsWith('+971')) { code = '971'; number = fullPhone.replace('+971', ''); }
            else if (fullPhone.startsWith('+965')) { code = '965'; number = fullPhone.replace('+965', ''); }
            else if (fullPhone.startsWith('+212')) { code = '212'; number = fullPhone.replace('+212', ''); }
            else if (fullPhone.startsWith('+213')) { code = '213'; number = fullPhone.replace('+213', ''); }
        }

        form.reset({
            displayName: user?.displayName || userProfile.displayName || '',
            photoURL: user?.photoURL || userProfile.photoURL || '',
            phone: number,
            countryCode: code
        });
    }
  }, [userProfile, user, form]);

  const linkEmailInitializedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!user || linkEmailInitializedFor.current === user.uid) return;
    linkEmailInitializedFor.current = user.uid;
    // يظهر البريد الحالي كنقطة بداية فقط، والحقل قابل للتعديل لأي بريد آخر.
    setLinkEmail(user.email || '');
  }, [user]);

  const onProfileSubmit = async (values: z.infer<typeof profileFormSchema>) => {
    if (!user || !firestore) return;
    setIsSaving(true);
    try {
      const fullPhone = `+${values.countryCode}${values.phone.replace(/\D/g, '')}`;
      
      // تحديث Auth Profile
      await updateProfile(user, {
        displayName: values.displayName,
        photoURL: values.photoURL || null,
      });

      // تحديث Firestore Doc
      await updateDoc(doc(firestore, 'users', user.uid), {
        displayName: values.displayName,
        photoURL: values.photoURL || '',
        phone: fullPhone,
        updatedAt: serverTimestamp()
      });

      await reloadUser();
      toast({
        title: 'تم الحفظ بنجاح',
        description: 'تم تحديث معلومات ملفك الشخصي ورقم هاتفك.',
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'خطأ',
        description: error.message || 'فشل تحديث البيانات.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!user) return;
    setIsUploading(true);
    try {
        const url = await uploadImage({ file, uid: user.uid });
        form.setValue('photoURL', url, { shouldValidate: true });
        toast({ title: "تم رفع الصورة بنجاح" });
    } catch (err: any) {
        toast({ variant: "destructive", title: "فشل الرفع", description: err?.message || "خطأ في الاتصال بالخادم" });
    } finally {
        setIsUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };


  const providerIds = (user?.providerData || []).map((provider) => provider.providerId);
  const googleProvider = (user?.providerData || []).find((provider) => provider.providerId === 'google.com');
  const emailProvider = (user?.providerData || []).find((provider) => provider.providerId === 'password');
  const hasGoogle = providerIds.includes('google.com');
  const hasEmail = providerIds.includes('password');
  void providersVersion;

  const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleLinkGoogle = async () => {
    if (!user) return;
    const googleEmail = linkGoogleEmail.trim().toLowerCase();
    if (googleEmail && !isValidEmail(googleEmail)) {
      toast({ variant: 'destructive', title: 'اكتب بريد جوجل صحيح', description: 'سيب الحقل فاضي لو عايز تختار الحساب من نافذة جوجل، أو اكتب بريد الحساب اللي عايز تربطه.' });
      return;
    }
    setIsLinking('google');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: 'select_account',
        ...(googleEmail ? { login_hint: googleEmail } : {}),
      });
      await linkWithPopup(user, provider);
      await reloadUser();
      setProvidersVersion((value) => value + 1);
      notifyPlatformEvent('account_updated', 'تم ربط حساب جوجل');
      toast({ title: 'تم ربط حساب جوجل بحسابك', description: 'تقدر تدخل بعد كده بجوجل أو برابط البريد.' });
    } catch (error: any) {
      const code = error?.code || '';
      toast({
        variant: 'destructive',
        title: 'تعذّر ربط حساب جوجل',
        description:
          code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use'
            ? 'حساب جوجل ده مربوط بحساب تاني في المنصة.'
            : code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request'
              ? 'اتقفلت نافذة جوجل قبل إكمال الربط.'
              : 'حاول تاني واختار أي حساب جوجل عايز تربطه، مش لازم يكون نفس بريد حسابك.',
      });
    } finally {
      setIsLinking(null);
    }
  };

  const canUnlink = providerIds.length > 1;

  const handleUnlink = async (providerId: string) => {
    if (!user) return;
    const label = providerId === 'google.com' ? 'حساب جوجل' : 'البريد';
    if (!canUnlink) {
      toast({ variant: 'destructive', title: 'اربط وسيلة دخول تانية الأول', description: `دي وسيلة الدخول الوحيدة لحسابك، لازم يكون عندك طريقة دخول تانية قبل إلغاء ربط ${label}.` });
      return;
    }
    setIsLinking(`${providerId}-unlink`);
    try {
      try {
        await unlink(user, providerId);
      } catch (error: any) {
        if (error?.code !== 'auth/requires-recent-login' || !hasGoogle) throw error;
        await reauthenticateWithPopup(user, new GoogleAuthProvider());
        await unlink(user, providerId);
      }
      setUnlinkTarget(null);
      if (providerId === 'password') {
        setLinkEmail('');
        setEmailLinkSent(false);
        setEmailLinkSentTo('');
      }
      if (providerId === 'google.com') setLinkGoogleEmail('');
      await reloadUser();
      setProvidersVersion((value) => value + 1);
      notifyPlatformEvent('account_updated', `تم إلغاء ربط ${label}`);
      toast({ title: `تم إلغاء ربط ${label}`, description: providerId === 'password' ? 'تقدر دلوقتي تكتب أي بريد تاني في حقل الربط وتربطه بنفس حسابك.' : 'تقدر دلوقتي تربط أي حساب جوجل تاني من هنا.' });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: `تعذّر إلغاء ربط ${label}`,
        description: error?.code === 'auth/requires-recent-login'
          ? 'لأمان حسابك سجل خروج ودخول من جديد، وبعدين جرّب إلغاء الربط.'
          : 'حاول تاني، ولو المشكلة استمرت سجل خروج ودخول من جديد.',
      });
    } finally {
      setIsLinking(null);
    }
  };

  const handleLinkEmail = async () => {
    const emailToLink = linkEmail.trim().toLowerCase();
    if (!isValidEmail(emailToLink)) {
      toast({ variant: 'destructive', title: 'اكتب البريد اللي عايز تربطه', description: 'تقدر تكتب أي بريد إلكتروني، مش لازم يكون نفس بريد حساب جوجل.' });
      return;
    }
    setIsSendingEmailLink(true);
    try {
      await sendEmailLinkForAccountLinking(auth, emailToLink);
      setEmailLinkSent(true);
      setEmailLinkSentTo(emailToLink);
      toast({
        title: 'اتبعت رابط ربط البريد',
        description: `افتح ${emailToLink} واضغط الرابط وانت مسجل دخولك، وهيتربط البريد ده بنفس حسابك.`,
      });
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'تعذّر إرسال رابط ربط البريد',
        description: emailLinkErrorMessage(error, 'حاول تاني بعد شوية.'),
      });
    } finally {
      setIsSendingEmailLink(false);
    }
  };

  const handleRequestDeletion = async () => {
    if (!user || !firestore) return;
    setIsRequestingDeletion(true);
    try {
      const reason = selectedReason === DELETION_REASONS[DELETION_REASONS.length - 1] && customReason.trim() ? customReason.trim() : selectedReason;
      await setDoc(doc(firestore, 'deletionRequests', user.uid), {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || '',
        reason,
        status: 'pending',
        requestedAt: serverTimestamp(),
        deleteAfter: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });
      notifyPlatformEvent('account_deletion_requested', `السبب: ${reason}`);
      toast({ title: 'تم تسجيل طلب حذف الحساب', description: 'هيتحذف تلقائياً بعد 7 أيام لو مسجلتش دخول خلالها، وتسجيل الدخول قبلها بيلغي الطلب.' });
      await signOut(auth);
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'تعذّر تسجيل طلب الحذف' });
    } finally { setIsRequestingDeletion(false); }
  };

  const handleSignOut = () => signOut(auth);

  if (isUserLoading) {
    return (
      <div className="flex justify-center items-center h-48">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto pb-20">
      <div className="md:col-span-1 flex flex-col items-center gap-6">
         <div className="relative group">
            <Avatar className="h-40 w-40 border-4 border-white dark:border-slate-800 shadow-2xl transition-transform group-hover:scale-105 duration-300">
                <AvatarImage src={user?.photoURL || ''} alt={user?.displayName || ''} className="object-cover" />
                <AvatarFallback className="text-5xl bg-primary/10 text-primary font-bold">
                    {user?.displayName?.substring(0, 2).toUpperCase() || 'U'}
                </AvatarFallback>
            </Avatar>
            {userProfile?.isVerified && (
                <div className="absolute bottom-2 right-2 bg-white dark:bg-slate-900 rounded-full p-0 shadow-lg border-2 border-slate-50 dark:border-slate-800 animate-in zoom-in duration-700">
                    <BadgeCheck className="h-10 w-10 fill-blue-500 text-white" />
                </div>
            )}
        </div>
        <div className="text-center space-y-1">
            <h2 className="text-2xl font-black tracking-tight">{user?.displayName || 'مستخدم جديد'}</h2>
            <div className="flex flex-col gap-1 items-center">
                <p className="text-sm text-muted-foreground font-medium">{user?.email}</p>
                <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10 rounded-full font-bold px-4 py-1 text-xs mt-2">
                    {userProfile?.phone || 'رقم الهاتف غير مسجل'}
                </Badge>
                {user?.metadata?.creationTime && (
                <Badge variant="outline" className="rounded-full font-bold px-4 py-1 text-xs mt-1">
                    مسجل من {new Date(user.metadata.creationTime).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })}
                </Badge>
                )}
            </div>
            
            <div className="mt-8 w-full max-w-[280px]">
                <div className="relative overflow-hidden rounded-[2rem] bg-slate-900 text-white shadow-2xl p-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <Fingerprint className="h-5 w-5 text-primary" />
                        <span className="text-[10px] font-black opacity-40 uppercase tracking-widest">Digital ID</span>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[9px] font-bold text-white/50 uppercase block">Global UID</label>
                        <code className="text-xs font-mono font-bold tracking-tighter truncate block text-primary/90 select-all">
                            {user?.uid}
                        </code>
                    </div>
                </div>
            </div>
        </div>
      </div>

      <div className="md:col-span-2 space-y-8">
        <Card className="border-0 shadow-xl rounded-[2rem] overflow-hidden bg-white dark:bg-slate-900">
          <CardHeader className="bg-primary/5 border-b border-primary/10">
            <CardTitle className="text-xl flex items-center gap-2">
              <UserIcon className="h-5 w-5 text-primary" />
              تعديل البيانات الشخصية
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onProfileSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="displayName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-bold text-sm">الأسم الكامل</FormLabel>
                      <FormControl>
                        <Input placeholder="أدخل اسمك هنا" className="h-12 rounded-xl bg-muted/50 border-0" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-3 gap-2">
                    <FormField
                        control={form.control}
                        name="countryCode"
                        render={({ field }) => (
                            <FormItem className="col-span-1">
                                <FormLabel className="font-bold text-sm">الرمز</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl>
                                        <SelectTrigger className="h-12 rounded-xl bg-muted/50 border-0 font-mono">
                                            <SelectValue />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent className="font-mono rounded-xl">
                                        <SelectItem value="20">+20</SelectItem>
                                        <SelectItem value="966">+966</SelectItem>
                                        <SelectItem value="971">+971</SelectItem>
                                        <SelectItem value="965">+965</SelectItem>
                                        <SelectItem value="212">+212</SelectItem>
                                        <SelectItem value="213">+213</SelectItem>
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
                                <FormLabel className="font-bold text-sm">رقم الهاتف (الواتساب)</FormLabel>
                                <FormControl>
                                    <div className="relative">
                                        <Phone className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                                        <Input placeholder="112147..." className="pr-10 h-12 rounded-xl bg-muted/50 border-0 font-mono" {...field} />
                                    </div>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                <FormField
                  control={form.control}
                  name="photoURL"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-bold text-sm">رابط الصورة الشخصية</FormLabel>
                      <FormControl>
                        <div className="flex gap-2">
                          <Input placeholder="رابط الصورة..." className="h-12 rounded-xl bg-muted/50 border-0 flex-grow text-xs font-mono" {...field} />
                          <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleFileUpload} />
                          <Button type="button" variant="outline" className="h-12 rounded-xl border-dashed gap-2" onClick={() => fileInputRef.current?.click()} disabled={isUploading}>
                            {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
                            رفع
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" disabled={isSaving} className="w-full h-14 rounded-2xl font-black text-lg gap-2 shadow-lg shadow-primary/20">
                  {isSaving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
                  حفظ البيانات والاعتماد
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>


        <Card className="border-0 shadow-xl rounded-[2rem] overflow-hidden bg-white dark:bg-slate-900">
          <CardHeader className="bg-primary/5 border-b border-primary/10">
            <CardTitle className="text-xl flex items-center gap-2">
              <LinkIcon className="h-5 w-5 text-primary" />
              ربط حساب جوجل والبريد
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <p className="text-sm font-bold leading-relaxed text-muted-foreground">
              الدخول بقى بالبريد بس من غير كلمة مرور. بعد إلغاء الربط تقدر تربط أي بريد أو أي حساب جوجل تاني، مش لازم نفس الحساب القديم.
            </p>

            <div className="flex flex-col gap-3 rounded-2xl bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white shadow-sm dark:bg-slate-800">
                  <svg className="h-5 w-5" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 12-4.53z"/></svg>
                </span>
                <div className="min-w-0">
                  <p className="font-black">حساب جوجل</p>
                  <p className="truncate text-xs font-bold text-muted-foreground" dir="ltr">{googleProvider?.email || 'مش مربوط — اختار أي حساب جوجل'}</p>
                </div>
              </div>
              {hasGoogle ? (
                <div className="flex shrink-0 items-center gap-2">
                  <Badge className="rounded-full bg-emerald-600 font-black hover:bg-emerald-600"><CheckCircle2 className="ms-1 h-3.5 w-3.5" /> مربوط</Badge>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setUnlinkTarget('google.com')} disabled={isLinking !== null || !canUnlink} title={!canUnlink ? 'دي وسيلة الدخول الوحيدة، اربط البريد الأول' : 'إلغاء ربط حساب جوجل'} className="rounded-full font-black text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40">
                    {isLinking === 'google.com-unlink' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Unlink className="h-4 w-4" />}
                    إلغاء الربط
                  </Button>
                </div>
              ) : (
                <div className="flex w-full shrink-0 flex-col gap-2 sm:w-72">
                  <Input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    dir="ltr"
                    aria-label="بريد حساب جوجل اللي عايز تربطه"
                    placeholder="بريد حساب جوجل (اختياري)"
                    value={linkGoogleEmail}
                    onChange={(event) => setLinkGoogleEmail(event.target.value)}
                    className="h-11 rounded-xl border-0 bg-white text-left font-bold dark:bg-slate-900"
                  />
                  <Button type="button" onClick={handleLinkGoogle} disabled={isLinking !== null} className="h-11 rounded-xl font-black gap-2">
                    {isLinking === 'google' ? <Loader2 className="h-4 w-4 animate-spin" /> : <LinkIcon className="h-4 w-4" />}
                    ربط أي حساب جوجل
                  </Button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3 rounded-2xl bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Mail className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-black">الدخول برابط البريد</p>
                  <p className="truncate text-xs font-bold text-muted-foreground" dir="ltr">{emailProvider?.email || 'مش مربوط — اكتب أي بريد للربط'}</p>
                </div>
              </div>
              {hasEmail ? (
                <div className="flex shrink-0 items-center gap-2">
                  <Badge className="rounded-full bg-emerald-600 font-black hover:bg-emerald-600"><CheckCircle2 className="ms-1 h-3.5 w-3.5" /> مربوط</Badge>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setUnlinkTarget('password')} disabled={isLinking !== null || !canUnlink} title={!canUnlink ? 'دي وسيلة الدخول الوحيدة، اربط حساب جوجل الأول' : 'إلغاء ربط البريد'} className="rounded-full font-black text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40">
                    {isLinking === 'password-unlink' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Unlink className="h-4 w-4" />}
                    إلغاء الربط
                  </Button>
                </div>
              ) : (
                <div className="flex w-full shrink-0 flex-col gap-2 sm:w-72">
                  <Input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    dir="ltr"
                    aria-label="البريد اللي عايز تربطه"
                    placeholder="اكتب أي بريد للربط"
                    value={linkEmail}
                    onChange={(event) => {
                      setLinkEmail(event.target.value);
                      setEmailLinkSent(false);
                      setEmailLinkSentTo('');
                    }}
                    className="h-11 rounded-xl border-0 bg-white text-left font-bold dark:bg-slate-900"
                  />
                  <Button type="button" variant="outline" onClick={handleLinkEmail} disabled={isSendingEmailLink || !isValidEmail(linkEmail)} className="h-11 rounded-xl font-black gap-2">
                    {isSendingEmailLink ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                    إرسال رابط الربط
                  </Button>
                </div>
              )}
            </div>

            {emailLinkSent && !hasEmail && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold leading-relaxed text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
                اتبعت رابط الربط إلى <span dir="ltr" className="font-black">{emailLinkSentTo}</span>. افتح البريد ده واضغط الرابط وانت لسه مسجل دخولك، وهيتربط بنفس حسابك.
              </div>
            )}

            {!canUnlink && (
              <p className="text-xs font-bold text-muted-foreground">
                إلغاء الربط بيشتغل لما يكون عندك وسيلتين دخول مربوطين، عشان حسابك ما يتقفلش عليك.
              </p>
            )}

            <AlertDialog open={unlinkTarget !== null} onOpenChange={(open) => { if (!open) setUnlinkTarget(null); }}>
              <AlertDialogContent dir="rtl" className="rounded-[2rem]">
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2">
                    <Unlink className="h-5 w-5 text-rose-500" />
                    إلغاء ربط {unlinkTarget === 'google.com' ? 'حساب جوجل' : 'البريد'}؟
                  </AlertDialogTitle>
                  <AlertDialogDescription className="font-semibold">
                    بعد الإلغاء مش هتقدر تسجل دخولك بالوسيلة دي تاني، لكن حسابك وبياناتك زي ما هما وتقدر تدخل بالوسيلة التانية المربوطة. وتقدر ترجع تربطها في أي وقت من هنا.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="rounded-xl font-bold">تراجع</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={(e) => { e.preventDefault(); if (unlinkTarget) void handleUnlink(unlinkTarget); }}
                    disabled={isLinking !== null}
                    className="rounded-xl font-black bg-rose-600 hover:bg-rose-700"
                  >
                    {isLinking !== null ? <Loader2 className="ms-1 h-4 w-4 animate-spin" /> : null}
                    تأكيد إلغاء الربط
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-xl rounded-[2rem] overflow-hidden bg-white dark:bg-slate-900 border-t-4 border-t-rose-500">
          <CardHeader className="bg-rose-500/5 border-b border-rose-500/10">
            <CardTitle className="text-xl flex items-center gap-2 text-rose-600">
              <Trash2 className="h-5 w-5" />
              حذف الحساب
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <p className="font-semibold text-muted-foreground flex items-start gap-2">
              <Clock className="h-5 w-5 shrink-0 text-rose-500" />
              بعد تأكيد الطلب هيتسجل خروجك، والحساب هيتحذف تلقائياً بعد 7 أيام لو مسجلتش دخول خلالها. تسجيل الدخول قبل انتهاء المهلة بيلغي طلب الحذف.
            </p>
            <RadioGroup value={selectedReason} onValueChange={setSelectedReason} className="space-y-2">
              {DELETION_REASONS.map((reason) => (
                <div key={reason} className="flex items-center gap-3 rounded-xl bg-muted/50 p-3">
                  <RadioGroupItem value={reason} id={reason} />
                  <Label htmlFor={reason} className="font-bold cursor-pointer">{reason}</Label>
                </div>
              ))}
            </RadioGroup>
            {selectedReason === DELETION_REASONS[DELETION_REASONS.length - 1] && (
              <Input placeholder="اكتب سبب الحذف" value={customReason} onChange={(e) => setCustomReason(e.target.value)} className="h-12 rounded-xl bg-muted/50 border-0" />
            )}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={isRequestingDeletion} className="w-full h-12 rounded-xl font-black gap-2">
                  <Trash2 className="h-4 w-4" /> طلب حذف الحساب
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent dir="rtl" className="rounded-[2rem]">
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-rose-500" /> متأكد من حذف حسابك؟</AlertDialogTitle>
                  <AlertDialogDescription className="font-semibold">
                    هيتسجل خروجك دلوقتي، ولو مسجلتش دخول خلال 7 أيام الحساب وبياناته هيتحذفوا نهائياً.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="rounded-xl font-bold">إلغاء</AlertDialogCancel>
                  <AlertDialogAction onClick={handleRequestDeletion} className="rounded-xl font-black bg-rose-600 hover:bg-rose-700">تأكيد طلب الحذف</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-xl rounded-[2rem] overflow-hidden bg-white dark:bg-slate-900 border-t-4 border-t-rose-500/20">
          <CardContent className="pt-6 space-y-4">
            <Button variant="outline" onClick={handleSignOut} className="w-full h-12 rounded-xl font-bold gap-2">
              <LogOut className="h-4 w-4" />
              تسجيل الخروج من الحساب
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
