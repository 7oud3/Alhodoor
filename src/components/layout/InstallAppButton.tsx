'use client';

import * as React from 'react';
import { CheckCircle2, Download, Share, Smartphone } from 'lucide-react';

/**
 * زر تحميل/تثبيت التطبيق الدائم في الصفحة الرئيسية —
 * عشان اللي كنسل إشعار التثبيت المنبثق يلاقيه تحت في أي وقت.
 */
export default function InstallAppButton() {
  const [deferred, setDeferred] = React.useState<any>(null);
  const [installed, setInstalled] = React.useState(false);
  const [showHint, setShowHint] = React.useState(false);
  const isIos = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

  React.useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone;
    if (standalone) setInstalled(true);
    const handler = (e: any) => {
      e.preventDefault();
      setDeferred(e);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (deferred) {
      deferred.prompt();
      const choice = await deferred.userChoice.catch(() => null);
      if (choice?.outcome === 'accepted') setInstalled(true);
      setDeferred(null);
      return;
    }
    setShowHint((v) => !v);
  };

  if (installed) {
    return (
      <p className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500/15 px-6 py-3.5 font-black text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 className="h-5 w-5" /> التطبيق مثبّت على جهازك بالفعل
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex h-14 items-center gap-2.5 rounded-2xl bg-blue-700 px-9 text-lg font-black text-white shadow-xl shadow-blue-700/25 transition hover:bg-blue-800"
      >
        <Download className="h-5 w-5" /> تحميل تطبيق الحضور
      </button>
      {showHint && (
        <p className="max-w-md text-center font-bold leading-relaxed text-muted-foreground">
          {isIos ? (
            <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
              <Share className="h-4 w-4 text-primary" />
              اضغط زر المشاركة في المتصفح ثم «إضافة إلى الشاشة الرئيسية» وهيتثبّت كتطبيق.
            </span>
          ) : (
            <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
              <Smartphone className="h-4 w-4 text-primary" />
              من قائمة المتصفح (⋮) اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».
            </span>
          )}
        </p>
      )}
    </div>
  );
}
