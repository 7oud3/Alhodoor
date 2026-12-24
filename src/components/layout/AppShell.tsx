'use client';

import * as React from 'react';
import {
  Archive,
  Award,
  BadgeCheck,
  Bell,
  BarChart3,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  Coins,
  Crown,
  FileText,
  Home as HomeIcon,
  LayoutGrid,
  LogIn,
  LogOut,
  MessageSquareText,
  MoreHorizontal,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  User,
  UserCircle,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useUser, useFirestore, useDoc, useMemoFirebase, useAuth } from '@/firebase';
import { doc } from 'firebase/firestore';
import { useAppConfig } from '@/hooks/use-app-config';
import Image from 'next/image';
import Footer from './Footer';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useAdmin } from '@/hooks/use-admin';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { signOut as firebaseSignOut } from 'firebase/auth';
import SyncIndicator from './SyncIndicator';
import NotificationsBell from './NotificationsBell';
import ReviewPopup from '@/components/features/reviews/ReviewPopup';
import { ModeToggle } from './ModeToggle';
import { Button } from '@/components/ui/button';

type NavItem = { name: string; href: string; icon: React.ElementType };

const NAV_ITEMS: NavItem[] = [
  { name: 'لوحة التحكم', href: '/dashboard', icon: LayoutGrid },
  { name: 'الطلاب', href: '/students', icon: Users },
  { name: 'المجموعات', href: '/groups', icon: Users },
  { name: 'الحضور', href: '/attendance', icon: ClipboardList },
  { name: 'المدفوعات', href: '/payments', icon: Wallet },
  { name: 'الامتحانات', href: '/exams', icon: FileText },
  { name: 'الجدول', href: '/schedule', icon: CalendarDays },
  { name: 'التقارير', href: '/reports', icon: BarChart3 },
  { name: 'شعاراتي', href: '/badges', icon: Award },
  { name: 'الإشعارات', href: '/notifications', icon: Bell },
  { name: 'صفحتي العامة', href: '/profile', icon: UserCircle },
  { name: 'الرسائل والتعليقات', href: '/messages', icon: MessageSquareText },
  { name: 'الباقات', href: '/plans', icon: Crown },
  { name: 'المحفظة', href: '/wallet', icon: Coins },
  { name: 'الإعدادات', href: '/settings', icon: SettingsIcon },
];

const MOBILE_ITEMS: NavItem[] = [
  { name: 'لوحة التحكم', href: '/dashboard', icon: HomeIcon },
  { name: 'الحضور', href: '/attendance', icon: CalendarCheck },
  { name: 'الطلاب', href: '/students', icon: Users },
  { name: 'المجموعات', href: '/groups', icon: Users },
  { name: 'المدفوعات', href: '/payments', icon: Wallet },
];

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const firestore = useFirestore();
  const { config } = useAppConfig();
  const pathname = usePathname();
  const router = useRouter();
  const [time, setTime] = React.useState<Date | null>(null);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  React.useEffect(() => {
    const saved = window.localStorage.getItem('alhodoor-sidebar');
    if (saved) setSidebarOpen(saved === 'open');
  }, []);
  const toggleSidebar = () => {
    setSidebarOpen((v) => {
      window.localStorage.setItem('alhodoor-sidebar', v ? 'closed' : 'open');
      return !v;
    });
  };

  const userDocRef = useMemoFirebase(
    () => (user ? doc(firestore, 'users', user.uid) : null),
    [user, firestore],
  );
  const { data: userProfile } = useDoc<any>(userDocRef);

  React.useEffect(() => {
    // الساعة تعرض الدقائق فقط؛ التحديث كل ثانية كان يعيد رسم الشل كله.
    setTime(new Date());
    const timer = setInterval(() => setTime(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  React.useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!moreOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  const { isAdmin } = useAdmin();

  const navItems = isAdmin
    ? [...NAV_ITEMS, { name: 'الإدارة', href: '/admin', icon: ShieldCheck }]
    : NAV_ITEMS;

  const moreItems = navItems.filter((item) => !MOBILE_ITEMS.some((m) => m.href === item.href));
  const displayName = userProfile?.displayName || user?.displayName || 'المعلم';

  const handleSignOut = () => {
    firebaseSignOut(auth).then(() => {
      router.push('/login');
    });
  };

  // صفحات الدخول وبوابة الأهل بدون شل (كما كان، + /auth/)
  const isAuthPage =
    pathname === '/' ||
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/forgot-password' ||
    pathname?.startsWith('/p/') ||
    pathname?.startsWith('/auth/') ||
    pathname === '/blog' ||
    pathname?.startsWith('/blog/') ||
    pathname?.startsWith('/pages/') ||
    pathname === '/pay' ||
    // صفحة الأدمن تفتح نظام الأدمن فقط، بدون شل المعلم أو أي إضافة
    pathname === '/admin' ||
    pathname?.startsWith('/admin/');

  if (isAuthPage) {
    const isAdminPage = pathname === '/admin' || pathname?.startsWith('/admin/');
    return (
      <div className="min-h-screen bg-background font-body text-foreground" dir="rtl">
        {isAdminPage ? <div className="py-6">{children}</div> : children}
      </div>
    );
  }

  const logo = (
    <span className="relative block h-11 w-11 shrink-0 overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-black/5">
      {config.appLogo ? (
        <Image src={config.appLogo} alt={config.appName} fill sizes="44px" className="object-contain p-1.5" />
      ) : null}
    </span>
  );

  const avatar = (size: string) => (
    <span className="relative shrink-0">
      <span
        className={cn(
          'flex items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-blue-600 to-sky-400 font-black text-white shadow-lg',
          size,
        )}
      >
        {userProfile?.photoURL || user?.photoURL ? (
          // صورة البروفايل المحفوظة في Firestore أولاً، وبـ img عادية لأن
          // رابطها على بوابة الملفات وليس ضمن نطاقات next/image المسموحة.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={userProfile?.photoURL || user?.photoURL}
            alt={displayName}
            className="h-full w-full object-cover object-center"
            referrerPolicy="no-referrer"
          />
        ) : (
          <User className="h-5 w-5" />
        )}
      </span>
      {userProfile?.isVerified && (
        <span className="absolute -bottom-0.5 -left-0.5 rounded-full bg-white shadow dark:bg-slate-900">
          <BadgeCheck className="h-4 w-4 fill-sky-500 text-white" />
        </span>
      )}
    </span>
  );

  return (
    <div className="flex min-h-screen bg-background font-body text-foreground" dir="rtl">
      {/* ---------- الشريط الجانبي الكحلي (ديسكتوب) ---------- */}
      <aside className={cn("sidebar-navy sticky top-0 hidden h-screen shrink-0 flex-col transition-all duration-300 lg:flex", sidebarOpen ? "w-[264px]" : "w-[84px]")}>
        <Link href="/" className="flex items-center gap-3 px-6 pb-5 pt-7">
          {logo}
          {sidebarOpen && (
            <span className="min-w-0">
              <span className="block truncate text-2xl font-black leading-tight text-white">
                {config.appName}
              </span>
              <span className="block text-xs font-semibold text-sky-200/80">منصة إدارة الحضور</span>
            </span>
          )}
        </Link>

        <nav aria-label="التنقل الرئيسي" className="flex-1 space-y-1 overflow-y-auto px-4 pb-4">
          {navItems.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-2xl px-4 py-3 text-[15px] font-bold transition-all',
                  active
                    ? 'bg-gradient-to-l from-blue-600 to-blue-500 text-white shadow-lg shadow-blue-950/40'
                    : 'text-blue-100/75 hover:bg-white/[0.07] hover:text-white',
                )}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                {sidebarOpen && item.name}
              </Link>
            );
          })}
        </nav>

        <div className={cn("space-y-4 px-4 pb-6", !sidebarOpen && "hidden")}>
          <div className="rounded-3xl border border-sky-300/20 bg-white/[0.06] p-4 backdrop-blur">
            <p className="flex items-center gap-2 font-black text-white">
              <CalendarDays className="h-5 w-5 text-sky-300" />
              تنظيم أفضل
            </p>
            <p className="mt-1 text-xs font-medium leading-relaxed text-blue-100/75">
              تابع الحضور والمدفوعات والامتحانات من مكان واحد.
            </p>
            <Button
              asChild
              className="mt-3 h-10 w-full rounded-xl bg-blue-600 font-black text-white shadow-lg hover:bg-blue-500"
            >
              <Link href="/schedule">اكتشف المزيد</Link>
            </Button>
          </div>

          {user ? (
            <div className="flex items-center gap-3 rounded-2xl px-2 py-1">
              {avatar('h-11 w-11')}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-black text-white">{displayName}</span>
                <span className="block text-[11px] font-semibold text-blue-100/60">حساب المعلم</span>
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="تسجيل الخروج"
                className="rounded-xl p-2 text-blue-100/70 transition-colors hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-5 w-5 -scale-x-100" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Button asChild variant="ghost" className="flex-1 rounded-xl font-black text-white hover:bg-white/10 hover:text-white">
                <Link href="/login">
                  <LogIn className="h-4 w-4" /> دخول
                </Link>
              </Button>
              <Button asChild className="flex-1 rounded-xl bg-blue-600 font-black text-white hover:bg-blue-500">
                <Link href="/signup">
                  <UserPlus className="h-4 w-4" /> حساب جديد
                </Link>
              </Button>
            </div>
          )}
        </div>
      </aside>

      {/* ---------- العمود الرئيسي ---------- */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
          <div className="mx-auto flex h-[72px] w-full max-w-screen-2xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarOpen ? 'إغلاق القائمة الجانبية' : 'فتح القائمة الجانبية'}
              className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-border bg-card shadow-sm transition-colors hover:bg-muted/60 lg:flex"
            >
              {sidebarOpen ? <PanelRightClose className="h-5 w-5" /> : <PanelRightOpen className="h-5 w-5" />}
            </button>
            {/* شعار الموبايل/التابلت (السايدبار مخفي) */}
            <Link href="/" className="flex items-center gap-2.5 lg:hidden">
              {logo}
              <span className="text-xl font-black tracking-tight">{config.appName}</span>
            </Link>

            {/* اختصار للطلاب (كان بحثاً شكلياً لا يعمل) */}
            <form
              className="relative hidden h-12 max-w-md flex-1 items-center lg:flex"
              onSubmit={(e) => { e.preventDefault(); const q = new FormData(e.currentTarget).get('q'); router.push('/students' + (q ? '?q=' + encodeURIComponent(String(q)) : '')); }}
            >
              <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input name="q" placeholder="ابحث عن طالب بالاسم أو الكود…" className="h-12 w-full rounded-2xl border border-border bg-card pr-12 pl-4 text-sm font-semibold shadow-sm outline-none focus:ring-2 focus:ring-primary/30" />
            </form>

            <div className="mr-auto flex items-center gap-2 sm:gap-3">
              <div className="hidden xl:block">
                <SyncIndicator />
              </div>

              <div className="hidden items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-4 py-2 text-xs font-black text-primary dark:text-sky-300 lg:flex">
                <span className="tabular-nums">
                  {time ? format(time, 'hh:mm a', { locale: ar }) : '--:--'}
                </span>
                <span className="opacity-30">|</span>
                <span>{time ? format(time, 'EEEE، d MMMM', { locale: ar }) : ''}</span>
              </div>

              {/* جرس الإشعارات (زي NodeLink) */}
              {user && <NotificationsBell />}

              {/* زر الوضع الداكن (next-themes داخل ModeToggle) */}
              <div className="rounded-2xl border border-border bg-card shadow-sm">
                <ModeToggle />
              </div>

              {isUserLoading ? (
                <div aria-hidden="true" className="flex items-center gap-2.5 rounded-2xl border border-border bg-card py-1.5 pl-2 pr-3 shadow-sm">
                  <span className="hidden sm:block">
                    <span className="block h-3.5 w-20 animate-pulse rounded bg-muted" />
                    <span className="mt-1.5 block h-2.5 w-10 animate-pulse rounded bg-muted" />
                  </span>
                  <span className="h-10 w-10 animate-pulse rounded-full bg-muted" />
                </div>
              ) : user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="flex items-center gap-2.5 rounded-2xl border border-border bg-card py-1.5 pl-2 pr-3 shadow-sm transition-colors hover:bg-muted/60"
                    >
                      <span className="hidden text-right sm:block">
                        <span className="block max-w-[120px] truncate text-sm font-black leading-tight">
                          {displayName}
                        </span>
                        <span className="block text-[11px] font-semibold text-muted-foreground">معلم</span>
                      </span>
                      {avatar('h-10 w-10')}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="w-72 rounded-3xl p-2 shadow-2xl"
                  >
                    <DropdownMenuLabel className="p-3">
                      <span className="flex items-center gap-2 text-base font-black">
                        {displayName}
                        {userProfile?.isVerified && (
                          <BadgeCheck className="h-4 w-4 fill-sky-500 text-white" />
                        )}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] font-semibold text-muted-foreground" dir="ltr">
                        {user.email}
                      </span>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {[
                      { name: 'لوحة التحكم', href: '/dashboard', icon: HomeIcon },
                      { name: 'أرشيف الطلاب العام', href: '/archive', icon: Archive },
                      { name: 'الإعدادات', href: '/settings', icon: SettingsIcon },
                    ].map((item) => (
                      <DropdownMenuItem key={item.href} asChild>
                        <Link
                          href={item.href}
                          className="flex cursor-pointer items-center justify-between rounded-2xl p-3 font-bold"
                        >
                          {item.name}
                          <span className="rounded-lg bg-primary/10 p-2 text-primary">
                            <item.icon className="h-4 w-4" />
                          </span>
                        </Link>
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={handleSignOut}
                      className="flex cursor-pointer items-center justify-between rounded-2xl p-3 font-bold text-rose-600 focus:text-rose-600"
                    >
                      تسجيل الخروج
                      <span className="rounded-lg bg-rose-500/10 p-2 text-rose-500">
                        <LogOut className="h-4 w-4" />
                      </span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <div className="flex items-center gap-2">
                  <Button asChild variant="ghost" className="h-11 rounded-xl px-4 font-black">
                    <Link href="/login">
                      <LogIn className="h-4 w-4" />
                      <span className="hidden sm:inline">تسجيل الدخول</span>
                      <span className="sm:hidden">دخول</span>
                    </Link>
                  </Button>
                  <Button asChild className="h-11 rounded-xl px-5 font-black shadow-lg shadow-primary/25">
                    <Link href="/signup">
                      <UserPlus className="h-4 w-4" /> إنشاء حساب
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-screen-2xl flex-1 px-3 pb-28 pt-4 sm:px-6 sm:pt-6 lg:pb-10">
          {config.adBannerEnabled && config.adBannerText ? (
            config.adBannerUrl ? (
              <a href={config.adBannerUrl} target="_blank" rel="noopener noreferrer" className="mb-4 block rounded-2xl bg-primary p-4 text-center font-black text-white shadow-lg shadow-primary/25">{config.adBannerText}</a>
            ) : (
              <div className="mb-4 rounded-2xl bg-primary p-4 text-center font-black text-white shadow-lg shadow-primary/25">{config.adBannerText}</div>
            )
          ) : null}
          {children}
        </main>

        <div className="pb-20 lg:pb-0">
          <Footer />
        </div>
      </div>

      {/* ---------- قائمة «المزيد» للموبايل ---------- */}
      {moreOpen && (
        <div className="fixed inset-x-3 bottom-24 z-50 mx-auto max-w-2xl lg:hidden">
          <div className="app-card max-h-[70dvh] overflow-y-auto p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-black">المزيد</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="إغلاق"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {moreItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex flex-col items-center gap-2 rounded-2xl px-2 py-4 text-xs font-black transition-colors',
                    isActive(pathname, item.href)
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted/60 text-foreground hover:bg-muted',
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  {item.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ---------- شريط التنقل السفلي (موبايل) ---------- */}
      <nav
        aria-label="التنقل السفلي"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border/70 bg-card/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid w-full max-w-2xl grid-cols-6">
          {MOBILE_ITEMS.map((item) => {
            const active = isActive(pathname, item.href) && !moreOpen;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-w-0 flex-col items-center gap-1 px-0.5 py-2.5 text-[10px] font-black transition-colors sm:text-[11px]',
                  active ? 'text-primary dark:text-sky-300' : 'text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'rounded-xl px-3 py-1 transition-colors',
                    active && 'bg-primary/10 dark:bg-sky-400/10',
                  )}
                >
                  <item.icon className="h-5 w-5" />
                </span>
                <span className="max-w-full truncate">{item.name}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className={cn(
              'flex min-w-0 flex-col items-center gap-1 px-0.5 py-2.5 text-[10px] font-black transition-colors sm:text-[11px]',
              moreOpen ? 'text-primary dark:text-sky-300' : 'text-muted-foreground',
            )}
          >
            <span
              className={cn(
                'rounded-xl px-3 py-1 transition-colors',
                moreOpen && 'bg-primary/10 dark:bg-sky-400/10',
              )}
            >
              <MoreHorizontal className="h-5 w-5" />
            </span>
            المزيد
          </button>
        </div>
      </nav>
          {user && <ReviewPopup />}
</div>
  );
}
