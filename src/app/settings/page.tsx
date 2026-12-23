'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  Coins,
  Crown,
  Facebook,
  FileText,
  LifeBuoy,
  MessageCircle,
  Monitor,
  Moon,
  Palette,
  Send,
  ShieldCheck,
  Sun,
  Twitter,
  UserCircle,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';

import { useUser } from '@/firebase';
import { useAppConfig } from '@/hooks/use-app-config';
import { useStudentIdSettings } from '@/hooks/use-app-data';
import { PageHeader, PageHeaderTitle, PageHeaderDescription } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const QUICK_LINKS = [
  { name: 'إدارة الحساب', desc: 'الاسم والصورة والبيانات', href: '/account', icon: UserCircle, color: 'bg-blue-600/10 text-blue-700 dark:text-sky-300' },
  { name: 'المجموعات', desc: 'مجموعاتك ومواعيدها وطلابها', href: '/groups', icon: Users, color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
  { name: 'الجدول', desc: 'مواعيد الحصص الأسبوعية', href: '/schedule', icon: CalendarDays, color: 'bg-violet-500/10 text-violet-600 dark:text-violet-400' },
  { name: 'الباقات', desc: 'مجانية كاملة + مساعد بشري', href: '/plans', icon: Crown, color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  { name: 'المحفظة', desc: 'رصيدك وطلبات السحب', href: '/wallet', icon: Coins, color: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
  { name: 'الطلاب', desc: 'إضافة وإدارة الطلاب', href: '/students', icon: Users, color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' },
];

export default function SettingsPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { user } = useUser();
  const { config } = useAppConfig();
  const { studentIdType, setStudentIdType } = useStudentIdSettings();
  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const go = (href: string) => {
    if (!user) setShowAuthDialog(true);
    else router.push(href);
  };

  const socials = [
    { name: 'فيسبوك', href: config.facebook, icon: Facebook, color: 'text-blue-600' },
    { name: 'تويتر (X)', href: config.twitter, icon: Twitter, color: 'text-sky-500' },
    { name: 'تليجرام', href: config.telegram, icon: Send, color: 'text-indigo-500' },
    { name: 'قناتنا', href: config.whatsappChannel, icon: MessageCircle, color: 'text-emerald-500' },
  ].filter((s) => s.href);

  const legal = [
    { name: 'سياسة الخصوصية', href: '/privacy', icon: ShieldCheck },
    { name: 'اتفاقية الاستخدام', href: '/terms', icon: FileText },
    { name: 'من نحن', href: '/about', icon: Users },
    { name: 'اتصل بنا', href: '/pages/contact-us', icon: LifeBuoy },
  ];

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 pb-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader className="border-0 pb-0">
          <PageHeaderTitle className="text-3xl font-black">الإعدادات</PageHeaderTitle>
          <PageHeaderDescription>حسابك ومجموعاتك ومظهر المنصة وكل حاجة في مكان واحد.</PageHeaderDescription>
        </PageHeader>
        <Button variant="outline" onClick={() => router.back()} className="h-12 rounded-xl px-6 font-bold">
          <ArrowLeft className="h-4 w-4" /> رجوع
        </Button>
      </div>

      {/* بطاقة الحساب */}
      <section className="sidebar-navy overflow-hidden rounded-[2rem] p-7 text-white shadow-xl sm:p-9">
        <div className="flex flex-wrap items-center gap-5">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-white/15 text-2xl font-black backdrop-blur">
            {(user?.displayName || 'م').slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-2xl font-black">{user?.displayName || 'حساب المعلم'}</p>
            <p className="truncate font-semibold text-blue-100/75" dir="ltr">{user?.email || ''}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge className="rounded-lg bg-emerald-500 font-black text-white hover:bg-emerald-500">
                الباقة المجانية — تحكم كامل
              </Badge>
              <Badge className="rounded-lg bg-white/15 font-black text-white hover:bg-white/15">
                {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                {online ? 'متصل ومتزامن' : 'أوفلاين — هيتزامن لما النت يرجع'}
              </Badge>
            </div>
          </div>
          <Button
            onClick={() => go('/account')}
            className="h-12 rounded-xl bg-white px-6 font-black text-blue-900 shadow-lg hover:bg-blue-50"
          >
            إدارة الحساب
          </Button>
        </div>
      </section>

      {/* روابط سريعة */}
      <section>
        <h2 className="mb-4 text-xl font-black">إعداداتك السريعة</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_LINKS.map((item) => (
            <button key={item.href} type="button" onClick={() => go(item.href)} className="app-card app-card-hover p-6 text-right">
              <span className={cn('flex h-12 w-12 items-center justify-center rounded-2xl', item.color)}>
                <item.icon className="h-6 w-6" />
              </span>
              <p className="mt-3 flex items-center justify-between text-lg font-black">
                {item.name}
                <ChevronLeft className="h-5 w-5 text-muted-foreground" />
              </p>
              <p className="mt-1 font-semibold text-muted-foreground">{item.desc}</p>
            </button>
          ))}
        </div>
      </section>

      {/* المظهر */}
      <Card className="app-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-3 text-xl font-black">
            <span className="rounded-xl bg-emerald-500/10 p-2 text-emerald-500">
              <Palette className="h-5 w-5" />
            </span>
            المظهر
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-muted p-1.5">
            {[
              { value: 'light', label: 'فاتح', icon: Sun },
              { value: 'dark', label: 'داكن', icon: Moon },
              { value: 'system', label: 'النظام', icon: Monitor },
            ].map((option) => (
              <Button
                key={option.value}
                variant={theme === option.value ? 'default' : 'ghost'}
                onClick={() => setTheme(option.value)}
                className="h-11 rounded-xl font-black"
              >
                <option.icon className="h-4 w-4" /> {option.label}
              </Button>
            ))}
          </div>
          <p className="mt-4 flex items-center gap-2 font-semibold text-muted-foreground">
            {online ? <Wifi className="h-4 w-4 text-emerald-500" /> : <WifiOff className="h-4 w-4 text-amber-500" />}
            المنصة تشتغل بدون نت: الحضور والعمليات تتسجل على جهازك وتتزامن مع السحابة أول ما النت يرجع.
          </p>
        </CardContent>
      </Card>


      {/* معرفات الطلاب */}
      <Card className="app-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-3 text-xl font-black">
            <span className="rounded-xl bg-blue-500/10 p-2 text-blue-500"><Users className="h-5 w-5" /></span>
            معرفات الطلاب
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 font-semibold text-muted-foreground">اختار شكل معرف كل طالب اللي هتستخدمه في تسجيل الحضور، وتقدر تعدل معرف أي طالب من صفحة الطلاب.</p>
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1.5">
            <Button variant={studentIdType === 'numbers' ? 'default' : 'ghost'} onClick={() => setStudentIdType('numbers')} className="h-11 rounded-xl font-black">أرقام</Button>
            <Button variant={studentIdType === 'symbols' ? 'default' : 'ghost'} onClick={() => setStudentIdType('symbols')} className="h-11 rounded-xl font-black">رموز</Button>
          </div>
        </CardContent>
      </Card>

      {/* تواصل ودعم */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {socials.length > 0 && (
          <Card className="app-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-3 text-xl font-black">
                <span className="rounded-xl bg-blue-500/10 p-2 text-blue-500">
                  <MessageCircle className="h-5 w-5" />
                </span>
                تواصل معنا
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              {socials.map((social) => (
                <Button key={social.name} variant="outline" asChild className="h-14 rounded-2xl font-black">
                  <a href={social.href} target="_blank" rel="noopener noreferrer">
                    <social.icon className={cn('h-5 w-5', social.color)} /> {social.name}
                  </a>
                </Button>
              ))}
            </CardContent>
          </Card>
        )}
        <Card className="app-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-3 text-xl font-black">
              <span className="rounded-xl bg-slate-500/10 p-2 text-slate-500">
                <ShieldCheck className="h-5 w-5" />
              </span>
              الدعم والسياسات
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {legal.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center justify-between rounded-2xl p-3.5 font-bold transition-colors hover:bg-muted"
              >
                <span className="flex items-center gap-3">
                  <item.icon className="h-5 w-5 text-primary" /> {item.name}
                </span>
                <ChevronLeft className="h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <Dialog open={showAuthDialog} onOpenChange={setShowAuthDialog}>
        <DialogContent className="max-w-md overflow-hidden rounded-[2rem] p-0" dir="rtl">
          <div className="h-1.5 bg-gradient-to-l from-sky-400 via-blue-600 to-indigo-600" />
          <div className="space-y-6 p-8 text-center">
            <DialogHeader>
              <div className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
                <UserCircle className="h-10 w-10 text-primary" />
              </div>
              <DialogTitle className="text-2xl font-black">هوية المعلم</DialogTitle>
              <DialogDescription className="font-bold">
                سجّل دخولك عشان توصل لإعدادات حسابك وبياناتك.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3">
              <Button onClick={() => router.push('/login')} className="h-14 rounded-2xl text-lg font-black">
                تسجيل الدخول
              </Button>
              <Button onClick={() => router.push('/signup')} variant="outline" className="h-14 rounded-2xl text-lg font-black">
                إنشاء حساب جديد مجاناً
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
