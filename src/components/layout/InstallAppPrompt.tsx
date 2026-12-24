'use client';

import * as React from 'react';
import { Download, Share, X } from 'lucide-react';

const DISMISS_KEY = 'alhodoor-install-dismissed-at';

/** بطاقة تثبيت التطبيق (PWA) — بتظهر مرة وبتختفي أسبوع لو اتقفلت. */
export default function InstallAppPrompt() {
  const [deferred, setDeferred] = React.useState<any>(null);
  const [iosHint, setIosHint] = React.useState(false);
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone;
    if (standalone) return;
    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
    if (Date.now() - dismissedAt < 7 * 24 * 60 * 60 * 1000) return;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIos) {
      setIosHint(true);
      setVisible(true);
      return;
    }
    const handler = (e: any) => {
      e.preventDefault();
      setDeferred(e);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  };

  return (
    <div className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-md rounded-3xl border border-primary/20 bg-card/95 p-4 shadow-2xl backdrop-blur sm:bottom-6" dir="rtl">
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/api/icon/192" alt="الحضور" className="h-12 w-12 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <p className="font-black">ثبّت تطبيق الحضور</p>
          <p className="mt-0.5 text-sm font-medium leading-relaxed text-muted-foreground">
            {iosHint
              ? 'اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية» عشان يوصلك الإشعارات ويشتغل كتطبيق.'
              : 'وصول أسرع من الشاشة الرئيسية، شغل أوفلاين، وإشعارات فورية على جهازك.'}
          </p>
          {!iosHint && deferred && (
            <button
              type="button"
              onClick={async () => {
                deferred.prompt();
                await deferred.userChoice.catch(() => null);
                dismiss();
              }}
              className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2 text-sm font-black text-primary-foreground transition hover:opacity-90"
            >
              <Download className="h-4 w-4" /> تثبيت التطبيق
            </button>
          )}
          {iosHint && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-black text-primary">
              <Share className="h-4 w-4" /> مشاركة ← إضافة إلى الشاشة الرئيسية
            </p>
          )}
        </div>
        <button type="button" onClick={dismiss} aria-label="إغلاق" className="rounded-xl p-1.5 text-muted-foreground transition hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
