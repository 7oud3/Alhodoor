'use client';

import Link from 'next/link';
import { GraduationCap, ShieldCheck, Sparkles } from 'lucide-react';

const PLATFORM = [
  { href: '/', label: 'الرئيسية' },
  { href: '/plans', label: 'الباقات' },
  { href: '/blog', label: 'المدونة' },
  { href: '/signup', label: 'إنشاء حساب مجاني' },
  { href: '/login', label: 'تسجيل الدخول' },
];

const PAGES = [
  { href: '/pages/about-us', label: 'من نحن' },
  { href: '/pages/services', label: 'خدماتنا' },
  { href: '/pages/privacy-policy', label: 'سياسة الخصوصية' },
  { href: '/pages/terms-conditions', label: 'اتفاقية الاستخدام' },
  { href: '/pages/disclaimer', label: 'إخلاء المسؤولية' },
  { href: '/pages/contact-us', label: 'اتصل بنا' },
];

/** فوتر احترافي موحّد: اللوجو والاسم والوصف وروابط الصفحات والحقوق تحت. */
export default function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="sidebar-navy text-white" dir="rtl">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Link href="/" className="inline-flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/favicon.svg" alt="الحضور" className="h-14 w-14 rounded-2xl shadow-xl" />
            <span>
              <span className="block text-3xl font-black tracking-tight">الحضور</span>
              <span className="block text-sm font-bold text-sky-200">منصة المعلم المتكاملة</span>
            </span>
          </Link>
          <p className="mt-5 max-w-md font-semibold leading-relaxed text-blue-100/85">
            إدارة الحضور والغياب والطلاب والمجموعات والمدفوعات والامتحانات من مكان واحد،
            مع بوابة ولي أمر ومساعد ذكي وتطبيق قابل للتثبيت على جهازك.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-sm font-black">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-sky-100">
              <GraduationCap className="h-4 w-4" /> للمعلمين والمراكز
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-sky-100">
              <ShieldCheck className="h-4 w-4" /> بياناتك في أمان
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-sky-100">
              <Sparkles className="h-4 w-4" /> مساعد ذكي مدمج
            </span>
          </div>
        </div>

        <nav aria-label="روابط المنصة">
          <h3 className="text-lg font-black">المنصة</h3>
          <ul className="mt-4 space-y-2.5 font-bold text-blue-100/85">
            {PLATFORM.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="transition hover:text-white">{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="صفحات الموقع">
          <h3 className="text-lg font-black">الصفحات</h3>
          <ul className="mt-4 space-y-2.5 font-bold text-blue-100/85">
            {PAGES.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="transition hover:text-white">{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-white/15">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-center text-sm font-bold text-blue-100/75 sm:px-6 md:flex-row md:text-right">
          <p>جميع الحقوق محفوظة © {year} لمنصة الحضور — CybeNode</p>
          <p>صُنع لخدمة المعلمين وإدارة فصولهم بسهولة</p>
        </div>
      </div>
    </footer>
  );
}
