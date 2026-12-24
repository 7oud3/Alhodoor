'use client';

import { useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { PageHeader, PageHeaderDescription, PageHeaderTitle } from '@/components/layout/PageHeader';
import { NotificationRow } from '@/components/layout/NotificationsBell';
import { useNotifications } from '@/hooks/use-notifications';
import PushNotificationsCard from '@/components/layout/PushNotificationsCard';

export default function NotificationsPage() {
  const { items, unreadCount, markRead, markAllRead } = useNotifications();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const visible = filter === 'unread' ? items.filter((i) => !i.read) : items;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader className="mb-6">
        <PageHeaderTitle>الإشعارات</PageHeaderTitle>
        <PageHeaderDescription>
          تحديثات حسابك وإعلانات إدارة الحضور في مكان واحد، والأحدث دائماً في الأول.
        </PageHeaderDescription>
      </PageHeader>

      <PushNotificationsCard />
      <div className="app-card p-2 sm:p-3">
        <div className="flex items-center justify-between gap-2 px-2 pb-2 pt-1">
          <p className="text-sm font-black text-muted-foreground">
            {unreadCount > 0 ? `${unreadCount} إشعار غير مقروء` : 'كله مقروء'}
          </p>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-xs font-black text-primary transition-colors hover:bg-primary/10 dark:text-sky-300"
            >
              <CheckCheck className="h-4 w-4" />
              تعليم الكل كمقروء
            </button>
          )}
        </div>

        <div className="flex gap-2 px-2 pb-3">
          {([['all', 'الكل'], ['unread', 'غير المقروء']] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={
                filter === key
                  ? 'rounded-xl bg-primary px-4 py-2 text-sm font-black text-primary-foreground'
                  : 'rounded-xl bg-muted/70 px-4 py-2 text-sm font-black text-muted-foreground transition hover:bg-muted'
              }
            >
              {label}{key === 'unread' && unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="px-4 py-14 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-muted/70 text-muted-foreground">
              <Bell className="h-7 w-7" />
            </span>
            <p className="mt-4 text-lg font-black">{filter === 'unread' ? 'مفيش إشعارات غير مقروءة' : 'مفيش إشعارات لسه'}</p>
            <p className="mx-auto mt-1 max-w-sm text-sm font-medium leading-relaxed text-muted-foreground">
              لما يحصل تحديث على محفظتك أو باقتك أو يوصل إعلان من الإدارة، هتلاقيه هنا
              وهيظهر عدّاده على الجرس فوق.
            </p>
          </div>
        ) : (
          visible.map((item) => (
            <NotificationRow key={item.id} item={item} onOpen={(n) => void markRead(n)} />
          ))
        )}
      </div>
    </div>
  );
}
