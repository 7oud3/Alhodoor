'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Bell,
  BellRing,
  CheckCheck,
  Coins,
  Crown,
  Info,
  Megaphone,
  MessageCircle,
  ShieldCheck,
  AlertTriangle,
  Wallet,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useNotifications } from '@/hooks/use-notifications';
import { timeAgoAr, type AppNotification, type NotificationType } from '@/lib/notifications';
import { cn } from '@/lib/utils';

const TYPE_STYLE: Record<NotificationType, { icon: React.ElementType; classes: string }> = {
  info: { icon: Info, classes: 'bg-sky-500/10 text-sky-600 dark:text-sky-300' },
  success: { icon: ShieldCheck, classes: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' },
  warning: { icon: AlertTriangle, classes: 'bg-amber-500/10 text-amber-600 dark:text-amber-300' },
  money: { icon: Coins, classes: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' },
  withdrawal: { icon: Wallet, classes: 'bg-violet-500/10 text-violet-600 dark:text-violet-300' },
  package: { icon: Crown, classes: 'bg-amber-500/10 text-amber-600 dark:text-amber-300' },
  broadcast: { icon: Megaphone, classes: 'bg-blue-600/10 text-blue-600 dark:text-sky-300' },
  system: { icon: BellRing, classes: 'bg-slate-500/10 text-slate-600 dark:text-slate-300' },
  message: { icon: MessageCircle, classes: 'bg-blue-500/10 text-blue-600 dark:text-blue-300' },
};

export function NotificationIcon({ type }: { type?: NotificationType }) {
  const style = TYPE_STYLE[type || 'info'] || TYPE_STYLE.info;
  const Icon = style.icon;
  return (
    <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl', style.classes)}>
      <Icon className="h-5 w-5" />
    </span>
  );
}

export function NotificationRow({
  item,
  onOpen,
}: {
  item: AppNotification;
  onOpen?: (item: AppNotification) => void;
}) {
  const content = (
    <>
      <NotificationIcon type={item.type} />
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span className={cn('text-sm leading-snug', item.read ? 'font-bold' : 'font-black')}>
            {item.title}
          </span>
          {!item.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" />}
        </span>
        {item.body ? (
          <span className="mt-0.5 block text-[13px] font-medium leading-relaxed text-muted-foreground">
            {item.body}
          </span>
        ) : null}
        <span className="mt-1 block text-[11px] font-bold text-muted-foreground/80">
          {timeAgoAr(item.createdAt)}
        </span>
      </span>
    </>
  );
  const classes = cn(
    'flex w-full items-start gap-3 rounded-2xl p-3 text-right transition-colors hover:bg-muted/60',
    !item.read && 'bg-primary/[0.04]',
  );
  if (item.href) {
    return (
      <Link href={item.href} className={classes} onClick={() => onOpen?.(item)}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" className={classes} onClick={() => onOpen?.(item)}>
      {content}
    </button>
  );
}

/** جرس الإشعارات في الهيدر (زي NodeLink): بادج بعدد غير المقروء وقائمة منسدلة. */
export default function NotificationsBell() {
  const { items, unreadCount, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = React.useState(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={unreadCount ? `الإشعارات، ${unreadCount} غير مقروء` : 'الإشعارات'}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-border bg-card shadow-sm transition-colors hover:bg-muted/60"
        >
          <Bell className={cn('h-5 w-5', unreadCount > 0 && 'text-primary dark:text-sky-300')} />
          {unreadCount > 0 && (
            <span className="absolute -left-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow-lg shadow-rose-500/40 ring-2 ring-background">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-[min(92vw,380px)] overflow-hidden rounded-3xl p-0 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
          <p className="flex items-center gap-2 font-black">
            <BellRing className="h-4 w-4 text-primary" />
            الإشعارات
            {unreadCount > 0 && (
              <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] font-black text-rose-600 dark:text-rose-300">
                {unreadCount} جديد
              </span>
            )}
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

        <div className="max-h-[min(60dvh,440px)] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-muted/70 text-muted-foreground">
                <Bell className="h-6 w-6" />
              </span>
              <p className="mt-3 font-black">مفيش إشعارات لسه</p>
              <p className="mt-1 text-sm font-medium text-muted-foreground">
                أي تحديث على حسابك أو إعلان من الإدارة هيظهر هنا على طول.
              </p>
            </div>
          ) : (
            items.slice(0, 15).map((item) => (
              <NotificationRow
                key={item.id}
                item={item}
                onOpen={(n) => {
                  void markRead(n);
                  if (n.href) setOpen(false);
                }}
              />
            ))
          )}
        </div>

        <Link
          href="/notifications"
          onClick={() => setOpen(false)}
          className="block border-t border-border/60 px-4 py-3 text-center text-sm font-black text-primary transition-colors hover:bg-primary/5 dark:text-sky-300"
        >
          عرض كل الإشعارات
        </Link>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
