'use client';

import {
  addDoc,
  collection,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';

/**
 * نظام الإشعارات (زي NodeLink):
 * - إشعارات شخصية في users/{uid}/notifications (القواعد الحالية تسمح
 *   لصاحب الحساب والأدمن بالكتابة والقراءة هناك).
 * - إعلانات الإدارة في adminBroadcasts وتظهر لكل المعلمين في الجرس.
 */

export type NotificationType =
  | 'info'
  | 'success'
  | 'warning'
  | 'money'
  | 'withdrawal'
  | 'package'
  | 'broadcast'
  | 'system'
  | 'message';

export interface AppNotification {
  id: string;
  title: string;
  body?: string;
  type?: NotificationType;
  href?: string;
  read?: boolean;
  createdAt?: any;
  source: 'personal' | 'broadcast';
}

/** إنشاء إشعار شخصي لمستخدم (نفسه أو من الأدمن). لا يرمي أخطاء. */
export async function createNotification(
  firestore: Firestore,
  uid: string,
  input: { title: string; body?: string; type?: NotificationType; href?: string },
) {
  try {
    await addDoc(collection(firestore, 'users', uid, 'notifications'), {
      title: input.title,
      body: input.body || '',
      type: input.type || 'info',
      href: input.href || '',
      read: false,
      createdAt: serverTimestamp(),
    });
    // إشعار دفع حقيقي لأجهزة المستخدم عبر الـ Worker (أفضل جهد، لا يكسر العملية).
    void (async () => {
      try {
        const { getAuth } = await import('firebase/auth');
        const current = getAuth().currentUser;
        if (!current) return;
        const idToken = await current.getIdToken();
        const { WORKER_BASE_URL } = await import('@/lib/worker');
        await fetch(`${WORKER_BASE_URL}/push/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            idToken,
            uid,
            title: input.title,
            body: input.body || '',
            href: input.href || '/notifications',
          }),
        });
      } catch { /* الدفع إضافة جانبية */ }
    })();
  } catch {
    // الإشعار إضافة جانبية؛ فشله لا يجب أن يكسر العملية الأصلية.
  }
}

export function notificationTime(value: any): number {
  if (!value) return 0;
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.seconds === 'number') return value.seconds * 1000;
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? 0 : t;
}

/** وقت نسبي بالعربي: «منذ ٥ دقائق» إلخ. */
export function timeAgoAr(value: any): string {
  const t = notificationTime(value);
  if (!t) return '';
  const diff = Date.now() - t;
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'الآن';
  if (min < 60) return `منذ ${min} ${min === 1 ? 'دقيقة' : min === 2 ? 'دقيقتين' : 'دقائق'}`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `منذ ${hours} ${hours === 1 ? 'ساعة' : hours === 2 ? 'ساعتين' : 'ساعات'}`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `منذ ${days} ${days === 1 ? 'يوم' : days === 2 ? 'يومين' : 'أيام'}`;
  return new Date(t).toLocaleDateString('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

const BROADCAST_SEEN_KEY = 'alhodoor-broadcasts-seen-at';

export function getBroadcastsSeenAt(uid: string): number {
  try {
    return Number(window.localStorage.getItem(`${BROADCAST_SEEN_KEY}:${uid}`) || 0);
  } catch {
    return 0;
  }
}

export function setBroadcastsSeenAt(uid: string, at = Date.now()) {
  try {
    window.localStorage.setItem(`${BROADCAST_SEEN_KEY}:${uid}`, String(at));
  } catch {
    // تجاهل
  }
}
