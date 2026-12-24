'use client';

import * as React from 'react';
import { BellRing, BellOff, Send, Settings2 } from 'lucide-react';
import { useFirestore, useUser } from '@/firebase';
import { disablePush, enablePush, pushState, type PushState } from '@/lib/push';

const LABEL: Record<PushState, string> = {
  granted: 'الإشعارات شغالة على الجهاز ده',
  default: 'فعّل إشعارات الجهاز عشان توصلك التنبيهات حتى والتطبيق مقفول',
  denied: 'الإشعارات محظورة من المتصفح — فعّلها من إعدادات الموقع',
  unsupported: 'المتصفح ده مش بيدعم إشعارات الدفع — جرّب تثبيت التطبيق',
  'not-configured': 'إشعارات الدفع لسه مش مفعّلة من إدارة المنصة',
};

/** بطاقة تفعيل/إيقاف إشعارات الدفع في صفحة الإشعارات. */
export default function PushNotificationsCard() {
  const { user } = useUser();
  const firestore = useFirestore();
  const [state, setState] = React.useState<PushState>('default');
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    const refresh = () => setState(pushState());
    refresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  if (!user) return null;

  const toggle = async () => {
    setBusy(true);
    try {
      if (state === 'granted') {
        await disablePush(firestore, user.uid);
        setState('default');
      } else {
        setState(await enablePush(firestore, user.uid));
      }
    } finally {
      setBusy(false);
    }
  };

  const canToggle = state === 'granted' || state === 'default';

  const sendTest = async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification('إشعارات الحضور شغالة', {
        body: 'ده إشعار تجريبي — كده التنبيهات هتوصلك على الجهاز ده.',
        icon: '/api/icon/192',
        badge: '/api/icon/192',
        dir: 'rtl',
        lang: 'ar',
        data: { href: '/notifications' },
      } as NotificationOptions);
    } catch {}
  };
  return (
    <div className="app-card mb-4 flex items-center gap-3 p-4" dir="rtl">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        {state === 'granted' ? <BellRing className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-black">إعدادات إشعارات الجهاز</p>
        <p className="mt-0.5 text-sm font-bold leading-relaxed text-muted-foreground">{LABEL[state]}</p>
        {state === 'denied' && (
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-bold text-muted-foreground">
            <Settings2 className="h-4 w-4 shrink-0 text-primary" />
            من إعدادات الموقع في المتصفح ← الإشعارات ← اسمح، وبعدين ارجع هنا.
          </p>
        )}
      </div>
      {state === 'granted' && (
        <button
          type="button"
          onClick={() => void sendTest()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-primary/10 px-3.5 py-2 text-sm font-black text-primary transition hover:bg-primary/20 dark:text-sky-300"
        >
          <Send className="h-4 w-4" /> تجربة
        </button>
      )}
      {canToggle && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void toggle()}
          className="shrink-0 rounded-2xl bg-primary px-4 py-2 text-sm font-black text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
        >
          {busy ? '...' : state === 'granted' ? 'إيقاف' : 'تفعيل'}
        </button>
      )}
    </div>
  );
}
