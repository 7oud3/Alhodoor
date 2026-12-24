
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
  const [isRequestingDeletion, setIsRequestingDeletion] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isLinking, setIsLinking] = useState<string | null>(null);
  const [isUnlinking, setIsUnlinking] = useState<string | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>(DELETION_REASONS[0]);
  const [copied, setCopied] = useState(false);
  const [providerIds, setProviderIds] = useState<string[]>([]);
  const [unlinkTarget, setUnlinkTarget] = useState<string | null>(null);
  const [customReason, setCustomReason] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const userRef = useMemoFirebase(() => user ? doc(firestore, 'users', user.uid) : null, [user, firestore]);
  const { data: userProfile } = useDoc<any>(userRef);

  useEffect(() => {
    setProviderIds(user?.providerData?.map((p) => p.providerId) || []);
  }, [user]);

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


  const hasGoogle = providerIds.includes('google.com');
  const hasEmail = providerIds.includes('password');
  const canUnlink = providerIds.length > 1;

  const refreshProviders = async () => {
    await reloadUser();
    setProviderIds(auth.currentUser?.providerData?.map((p) => p.providerId) || []);
  };

  const handleLinkGoogle = async () => {
    if (!user) return;
    setIsLinking('google.com');
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await linkWithPopup(user, provider);
      await refreshProviders();
      notifyPlatformEvent('account_updated', 'تم ربط حساب جوجل');
      toast({ title: 'تم ربط حساب جوجل بنجاح', description: 'تقدر تسجل دخولك بجوجل أو ببريدك من دلوقتي.' });
    } catch (e: any) {
      const code = e?.code || '';
      toast({
        variant: 'destructive',
        title: 'تعذّر ربط حساب جوجل',
        description:
          code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use'
            ? 'حساب جوجل ده مربوط بحساب تاني على المنصة.'
            : code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request'
              ? 'اتقفلت نافذة جوجل قبل إتمام الربط.'
              : 'حاول تاني، ولو المشكلة استمرت سجل خروج ودخول من جديد.',
      });
    } finally { setIsLinking(null); }
  };

  const handleUnlink = async (providerId: string) => {
    if (!user) return;
    if (!canUnlink) {
      toast({ variant: 'destructive', title: 'مش هينفع تلغي الربط', description: 'دي وسيلة الدخول الوحيدة لحسابك. اربط وسيلة تانية الأول.' });
      return;
    }
    setIsUnlinking(providerId);
    try {
      try {
        await unlink(user, providerId);
      } catch (e: any) {
        if (e?.code !== 'auth/requires-recent-login') throw e;
        // إعادة تأكيد الهوية بجوجل لو مربوط، وبعدين إعادة محاولة إلغاء الربط
        if (!hasGoogle) throw e;
        await reauthenticateWithPopup(user, new GoogleAuthProvider());
        await unlink(user, providerId);
      }
      setUnlinkTarget(null);
      await refreshProviders();
      const label = providerId === 'google.com' ? 'جوجل' : 'البريد';
      notifyPlatformEvent('account_updated', `تم إلغاء ربط ${label}`);
      toast({ title: `تم إلغاء ربط ${label}`, description: 'مش هتقدر تسجل دخولك بالوسيلة دي تاني، وباقي وسائل الدخول شغالة زي ما هي.' });
    } catch (e: any) {
      toast({
        variant: 'destructive',
        title: 'تعذّر إلغاء الربط',
        description: e?.code === 'auth/requires-recent-login'
          ? 'لأمان حسابك سجل خروج ودخول من جديد، وبعدين جرّب إلغاء الربط.'
          : 'حاول تاني، ولو المشكلة استمرت سجل خروج ودخول من جديد.',
      });
    } finally { setIsUnlinking(null); }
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
              <ShieldCheck className="h-5 w-5 text-primary" />
              ربط الحسابات
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <p className="text-sm font-semibold text-muted-foreground">
              اربط حساب جوجل ببريدك عشان تسجل دخولك بأي وسيلة، وتقدر تلغي ربط أي وسيلة في أي وقت طالما في وسيلة تانية شغالة.
            </p>

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted/50 p-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-800 shadow-sm font-black text-lg">
                  <span className="bg-gradient-to-br from-blue-500 via-red-500 to-amber-500 bg-clip-text text-transparent">G</span>
                </span>
                <div className="min-w-0">
                  <p className="font-black">حساب جوجل</p>
                  <p className="text-xs font-semibold text-muted-foreground truncate">
                    {hasGoogle ? (user?.providerData?.find((p) => p.providerId === 'google.com')?.email || 'مربوط بحسابك') : 'مش مربوط لسه'}
                  </p>
                </div>
              </div>
              {hasGoogle ? (
                <div className="flex shrink-0 items-center gap-2">
                  <Badge className="rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 font-bold gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> مربوط
                  </Badge>
                  <Button
                    variant="outline"
                    disabled={!canUnlink || isUnlinking !== null}
                    onClick={() => setUnlinkTarget('google.com')}
                    className="h-10 rounded-xl font-bold gap-1.5 text-rose-600 border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-600"
                    title={!canUnlink ? 'دي وسيلة الدخول الوحيدة، اربط وسيلة تانية الأول' : 'إلغاء ربط حساب جوجل'}
                  >
                    {isUnlinking === 'google.com' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Unlink className="h-4 w-4" />}
                    إلغاء الربط
                  </Button>
                </div>
              ) : (
                <Button onClick={handleLinkGoogle} disabled={isLinking !== null} className="h-11 shrink-0 rounded-xl font-black gap-2">
                  {isLinking === 'google.com' ? <Loader2 className="h-4 w-4 animate-spin" /> : <LinkIcon className="h-4 w-4" />}
                  ربط حساب جوجل
                </Button>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted/50 p-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Mail className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-black">البريد الإلكتروني</p>
                  <p className="text-xs font-semibold text-muted-foreground truncate" dir="ltr">
                    {hasEmail ? (user?.email || '') : 'مش مربوط لسه'}
                  </p>
                </div>
              </div>
              {hasEmail ? (
                <div className="flex shrink-0 items-center gap-2">
                  <Badge className="rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 font-bold gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> مربوط
                  </Badge>
                  <Button
                    variant="outline"
                    disabled={!canUnlink || isUnlinking !== null}
                    onClick={() => setUnlinkTarget('password')}
                    className="h-10 rounded-xl font-bold gap-1.5 text-rose-600 border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-600"
                    title={!canUnlink ? 'دي وسيلة الدخول الوحيدة، اربط وسيلة تانية الأول' : 'إلغاء ربط البريد'}
                  >
                    {isUnlinking === 'password' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Unlink className="h-4 w-4" />}
                    إلغاء الربط
                  </Button>
                </div>
              ) : (
                <Badge variant="outline" className="shrink-0 rounded-full font-bold">غير مربوط</Badge>
              )}
            </div>

            {!canUnlink && (
              <p className="text-xs font-semibold text-muted-foreground">
                إلغاء الربط بيظهر لما يكون عندك وسيلتين دخول، عشان حسابك ما يتقفلش عليك.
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
                    disabled={isUnlinking !== null}
                    className="rounded-xl font-black bg-rose-600 hover:bg-rose-700"
                  >
                    {isUnlinking !== null ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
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
