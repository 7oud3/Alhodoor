'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ref, onValue, update, remove, serverTimestamp } from 'firebase/database';
import { useDatabase, useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import {
  CheckCircle2,
  Clock3,
  ExternalLink,
  Loader2,
  MessageSquareText,
  Search,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import { ProfileMessage } from '@/lib/public-profile';
import { BanterLoader } from '@/components/ui/banter-loader';

type Filter = 'all' | 'pending' | 'replied';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'pending', label: 'لسه من غير رد' },
  { id: 'replied', label: 'تم الرد عليها' },
];

function formatDate(ts?: number) {
  if (!ts) return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ts));
  } catch {
    return '—';
  }
}

export default function ProfileMessages() {
  const database = useDatabase();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();
  const [messages, setMessages] = useState<ProfileMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const off = onValue(
      ref(database, `profileMessages/${user.uid}`),
      (snap) => {
        const val = snap.val() || {};
        setMessages(
          Object.entries<any>(val)
            .map(([id, v]) => ({ id, ...v }))
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
        );
        setLoading(false);
      },
      () => setLoading(false),
    );
    return () => off();
  }, [database, user]);

  const pendingCount = useMemo(
    () => messages.filter((m) => !m.reply).length,
    [messages],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return messages.filter((m) => {
      if (filter === 'pending' && m.reply) return false;
      if (filter === 'replied' && !m.reply) return false;
      if (!q) return true;
      return (
        (m.name || '').toLowerCase().includes(q) ||
        (m.message || '').toLowerCase().includes(q) ||
        (m.reply || '').toLowerCase().includes(q)
      );
    });
  }, [messages, filter, query]);

  if (isUserLoading || loading) {
    return (
      <div className="flex justify-center py-16">
        <BanterLoader label="جاري تحميل الرسائل..." />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app-card p-8 text-center">
        <p className="font-black">سجّل دخولك الأول عشان تشوف رسائل صفحتك.</p>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-2xl bg-blue-600 px-6 py-3 font-black text-white"
        >
          تسجيل الدخول
        </Link>
      </div>
    );
  }

  const sendReply = async (m: ProfileMessage) => {
    const text = (drafts[m.id] ?? m.reply ?? '').trim();
    if (!text) {
      toast({ variant: 'destructive', title: 'اكتب الرد الأول' });
      return;
    }
    setSavingId(m.id);
    try {
      await update(ref(database, `profileMessages/${user.uid}/${m.id}`), {
        reply: text.slice(0, 1000),
        repliedAt: serverTimestamp(),
      });
      setDrafts((d) => ({ ...d, [m.id]: text }));
      toast({ title: 'اتنشر ردك على صفحتك' });
    } catch {
      toast({ variant: 'destructive', title: 'تعذّر نشر الرد، حاول تاني' });
    } finally {
      setSavingId(null);
    }
  };

  const deleteMessage = async (m: ProfileMessage) => {
    if (!window.confirm('تحذف الرسالة دي نهائياً من صفحتك؟')) return;
    setDeletingId(m.id);
    try {
      await remove(ref(database, `profileMessages/${user.uid}/${m.id}`));
      toast({ title: 'اتحذفت الرسالة' });
    } catch {
      toast({ variant: 'destructive', title: 'تعذّر الحذف، حاول تاني' });
    } finally {
      setDeletingId(null);
    }
  };

  const statusBadge = (m: ProfileMessage) =>
    m.reply ? (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
        <CheckCircle2 className="h-3.5 w-3.5" />
        تم الرد
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-50 px-3 py-1 text-xs font-black text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
        <Clock3 className="h-3.5 w-3.5" />
        مستنية ردك
      </span>
    );

  const replyControls = (m: ProfileMessage) => (
    <div className="space-y-2">
      <textarea
        value={drafts[m.id] ?? m.reply ?? ''}
        onChange={(e) => setDrafts((d) => ({ ...d, [m.id]: e.target.value }))}
        placeholder="اكتب ردك…"
        maxLength={1000}
        rows={2}
        aria-label={`الرد على رسالة ${m.name || 'زائر'}`}
        className="w-full min-w-0 rounded-2xl border border-border bg-background px-3 py-2.5 font-bold outline-none focus:ring-2 focus:ring-primary/30"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => sendReply(m)}
          disabled={savingId === m.id}
          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 font-black text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-500 disabled:opacity-50 sm:flex-none"
        >
          {savingId === m.id ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4 -scale-x-100" />
          )}
          {m.reply ? 'تحديث الرد' : 'نشر الرد'}
        </button>
        <button
          type="button"
          aria-label="حذف الرسالة"
          onClick={() => deleteMessage(m)}
          disabled={deletingId === m.id}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 transition hover:bg-rose-100 disabled:opacity-50 dark:bg-rose-950/40 dark:hover:bg-rose-950/70"
        >
          {deletingId === m.id ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Trash2 className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );

  const messageBody = (m: ProfileMessage) => (
    <div className="min-w-0">
      <p className="whitespace-pre-line break-words font-semibold leading-relaxed">
        {m.message}
      </p>
      {m.reply && (
        <p className="mt-2 whitespace-pre-line break-words rounded-2xl bg-primary/5 p-3 font-semibold leading-relaxed">
          <span className="font-black text-primary">ردك: </span>
          {m.reply}
        </p>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* شريط الأدوات: إحصائيات + بحث + فلاتر */}
      <section className="app-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <MessageSquareText className="h-6 w-6" />
          </span>
          <div className="min-w-40 flex-1">
            <h2 className="text-lg font-black">جدول الرسائل والتعليقات</h2>
            <p className="mt-0.5 text-sm font-semibold text-muted-foreground">
              {messages.length} رسالة على صفحتك
              {pendingCount > 0 ? `، منها ${pendingCount} مستنية ردك` : '، وكلها اترد عليها'}
            </p>
          </div>
          <Link
            href={`/u/${user.uid}`}
            target="_blank"
            className="inline-flex h-11 items-center gap-1.5 rounded-2xl border border-border bg-card px-4 font-black transition hover:bg-muted/60"
          >
            <ExternalLink className="h-4 w-4" />
            صفحتي العامة
          </Link>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="دوّر باسم المرسل أو نص الرسالة…"
              aria-label="بحث في الرسائل"
              className="h-12 w-full rounded-2xl border border-border bg-background pr-12 pl-4 font-bold outline-none focus:ring-2 focus:ring-primary/30"
            />
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="فلترة الرسائل">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className={`h-11 rounded-2xl px-4 font-black transition ${
                  filter === f.id
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {f.label}
                {f.id === 'pending' && pendingCount > 0 ? ` (${pendingCount})` : ''}
              </button>
            ))}
          </div>
        </div>
      </section>

      {visible.length === 0 ? (
        <section className="app-card p-10 text-center">
          <MessageSquareText className="mx-auto h-10 w-10 text-muted-foreground/60" />
          <p className="mt-3 font-black">
            {messages.length === 0
              ? 'لسه مفيش رسائل على صفحتك.'
              : 'مفيش رسائل مطابقة للبحث أو الفلتر ده.'}
          </p>
          {messages.length === 0 && (
            <p className="mt-1 text-sm font-semibold text-muted-foreground">
              شارك رابط صفحتك العامة، وأي رسالة توصلك هتظهر هنا في الجدول.
            </p>
          )}
        </section>
      ) : (
        <>
          {/* جدول الشاشات المتوسطة والكبيرة */}
          <section className="app-card hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-right">
                <thead>
                  <tr className="bg-muted/60 text-sm font-black text-muted-foreground">
                    <th scope="col" className="px-5 py-4">المرسل</th>
                    <th scope="col" className="px-5 py-4">الرسالة</th>
                    <th scope="col" className="whitespace-nowrap px-5 py-4">التاريخ</th>
                    <th scope="col" className="whitespace-nowrap px-5 py-4">الحالة</th>
                    <th scope="col" className="min-w-64 px-5 py-4">ردك</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((m) => (
                    <tr
                      key={m.id}
                      className="border-t border-border/60 align-top transition-colors hover:bg-muted/30"
                    >
                      <td className="px-5 py-4">
                        <span className="flex items-center gap-2 font-black">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-400 text-white">
                            <User className="h-4 w-4" />
                          </span>
                          <span className="break-words">{m.name || 'زائر'}</span>
                        </span>
                      </td>
                      <td className="max-w-md px-5 py-4">{messageBody(m)}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm font-bold text-muted-foreground">
                        {formatDate(m.createdAt)}
                      </td>
                      <td className="px-5 py-4">{statusBadge(m)}</td>
                      <td className="px-5 py-4">{replyControls(m)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* بطاقات الموبايل */}
          <section className="space-y-3 md:hidden" aria-label="رسائل صفحتك">
            {visible.map((m) => (
              <article key={m.id} className="app-card space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-400 text-white">
                    <User className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-black">{m.name || 'زائر'}</span>
                    <span className="block text-xs font-bold text-muted-foreground">
                      {formatDate(m.createdAt)}
                    </span>
                  </span>
                  {statusBadge(m)}
                </div>
                {messageBody(m)}
                {replyControls(m)}
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
