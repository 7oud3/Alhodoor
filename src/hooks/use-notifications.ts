'use client';

import * as React from 'react';
import {
  collection,
  doc,
  limit,
  orderBy,
  query,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import {
  getBroadcastsSeenAt,
  notificationTime,
  setBroadcastsSeenAt,
  type AppNotification,
} from '@/lib/notifications';

/**
 * يجمع الإشعارات الشخصية + إعلانات الإدارة في قائمة واحدة مرتبة
 * بالأحدث، مع عدّاد غير المقروء وأدوات التعليم كمقروء.
 */
export function useNotifications() {
  const { user } = useUser();
  const firestore = useFirestore();
  const [broadcastsSeenAt, setSeenAt] = React.useState(0);

  React.useEffect(() => {
    if (user) setSeenAt(getBroadcastsSeenAt(user.uid));
  }, [user]);

  const personalQuery = useMemoFirebase(
    () =>
      user
        ? query(
            collection(firestore, 'users', user.uid, 'notifications'),
            orderBy('createdAt', 'desc'),
            limit(50),
          )
        : null,
    [user, firestore],
  );
  const { data: personal } = useCollection<any>(personalQuery);

  const broadcastsQuery = useMemoFirebase(
    () =>
      user
        ? query(collection(firestore, 'adminBroadcasts'), orderBy('createdAt', 'desc'), limit(20))
        : null,
    [user, firestore],
  );
  const { data: broadcasts } = useCollection<any>(broadcastsQuery);

  const items: AppNotification[] = React.useMemo(() => {
    const personalItems: AppNotification[] = (personal || []).map((n: any) => ({
      id: n.id,
      title: n.title || 'إشعار',
      body: n.body || '',
      type: n.type || 'info',
      href: n.href || '',
      read: !!n.read,
      createdAt: n.createdAt,
      source: 'personal',
    }));
    const broadcastItems: AppNotification[] = (broadcasts || []).map((b: any) => ({
      id: `broadcast-${b.id}`,
      title: 'إعلان من إدارة الحضور',
      body: b.text || '',
      type: 'broadcast',
      href: '',
      read: notificationTime(b.createdAt) <= broadcastsSeenAt,
      createdAt: b.createdAt,
      source: 'broadcast',
    }));
    return [...personalItems, ...broadcastItems].sort(
      (a, b) => notificationTime(b.createdAt) - notificationTime(a.createdAt),
    );
  }, [personal, broadcasts, broadcastsSeenAt]);

  const unreadCount = items.filter((n) => !n.read).length;

  const markRead = React.useCallback(
    async (item: AppNotification) => {
      if (!user || item.read) return;
      if (item.source === 'broadcast') {
        const at = Math.max(broadcastsSeenAt, notificationTime(item.createdAt));
        setBroadcastsSeenAt(user.uid, at);
        setSeenAt(at);
        return;
      }
      try {
        await updateDoc(doc(firestore, 'users', user.uid, 'notifications', item.id), {
          read: true,
        });
      } catch {
        // تجاهل
      }
    },
    [user, firestore, broadcastsSeenAt],
  );

  const markAllRead = React.useCallback(async () => {
    if (!user) return;
    const now = Date.now();
    setBroadcastsSeenAt(user.uid, now);
    setSeenAt(now);
    const unread = (personal || []).filter((n: any) => !n.read);
    if (!unread.length) return;
    try {
      const batch = writeBatch(firestore);
      unread.forEach((n: any) =>
        batch.update(doc(firestore, 'users', user.uid, 'notifications', n.id), { read: true }),
      );
      await batch.commit();
    } catch {
      // تجاهل
    }
  }, [user, firestore, personal]);

  return { items, unreadCount, markRead, markAllRead };
}
