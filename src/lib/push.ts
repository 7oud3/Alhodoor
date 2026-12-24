'use client';

/**
 * إشعارات دفع حقيقية (FCM Web Push) للمستخدمين المسجلين.
 * - تحتاج متغير البيئة NEXT_PUBLIC_FIREBASE_VAPID_KEY (مفتاح Web Push
 *   العام من Firebase Console ← Project settings ← Cloud Messaging).
 *   من غيره الزر بيظهر حالة «مش مفعّلة» ومفيش حاجة بتتكسر.
 * - التوكن بيتحفظ في users/{uid}/fcmTokens/{hash} عشان الـ Worker يبعت له.
 * - العرض في الخلفية من public/sw.js (push + notificationclick).
 */

import { doc, serverTimestamp, setDoc, deleteDoc, type Firestore } from 'firebase/firestore';
import { firebaseConfig } from '@/firebase/config';

export type PushState =
  | 'unsupported'
  | 'not-configured'
  | 'default'
  | 'granted'
  | 'denied';

export function pushState(): PushState {
  if (typeof window === 'undefined') return 'unsupported';
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return 'unsupported';
  }
  if (!process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY) return 'not-configured';
  return Notification.permission as PushState;
}

async function tokenDocId(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}

async function messaging() {
  const { initializeApp, getApps } = await import('firebase/app');
  const { getMessaging, isSupported } = await import('firebase/messaging');
  if (!(await isSupported().catch(() => false))) return null;
  const app = getApps()[0] || initializeApp(firebaseConfig);
  return getMessaging(app);
}

/** تفعيل الإشعارات: إذن المتصفح + توكن FCM + حفظه لحساب المستخدم. */
export async function enablePush(firestore: Firestore, uid: string): Promise<PushState> {
  const state = pushState();
  if (state === 'unsupported' || state === 'not-configured' || state === 'denied') return state;
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission as PushState;
  const msg = await messaging();
  if (!msg) return 'unsupported';
  const { getToken, onMessage } = await import('firebase/messaging');
  const registration = await navigator.serviceWorker.ready;
  const token = await getToken(msg, {
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: registration,
  }).catch(() => null);
  if (!token) return 'default';
  await setDoc(doc(firestore, 'users', uid, 'fcmTokens', await tokenDocId(token)), {
    token,
    platform: 'web',
    userAgent: navigator.userAgent.slice(0, 200),
    updatedAt: serverTimestamp(),
  });
  // إشعار والصفحة مفتوحة: اعرضه كنظامي برضه عشان يوصل أكيد.
  onMessage(msg, (payload) => {
    const title = payload.notification?.title || payload.data?.title || 'الحضور';
    const body = payload.notification?.body || payload.data?.body || '';
    registration.showNotification(title, {
      body,
      icon: '/api/icon/192',
      badge: '/api/icon/192',
      dir: 'rtl',
      lang: 'ar',
      data: { href: payload.data?.href || payload.fcmOptions?.link || '/notifications' },
    }).catch(() => {});
  });
  return 'granted';
}

/** إيقاف إشعارات الجهاز ده: حذف التوكن من حساب المستخدم. */
export async function disablePush(firestore: Firestore, uid: string): Promise<void> {
  const msg = await messaging();
  if (!msg) return;
  const { getToken, deleteToken } = await import('firebase/messaging');
  const registration = await navigator.serviceWorker.ready;
  const token = await getToken(msg, {
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: registration,
  }).catch(() => null);
  if (token) {
    await deleteDoc(doc(firestore, 'users', uid, 'fcmTokens', await tokenDocId(token))).catch(() => {});
  }
  await deleteToken(msg).catch(() => {});
}
