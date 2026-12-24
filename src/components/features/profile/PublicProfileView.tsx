'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ref,
  onValue,
  push,
  update,
  remove,
  serverTimestamp,
} from 'firebase/database';
import { useDatabase, useUser } from '@/firebase';
import {
  BadgeCheck,
  Check,
  Copy,
  Facebook,
  Globe,
  Instagram,
  Loader2,
  MessageCircle,
  Music2,
  Send,
  Share2,
  Trash2,
  Twitter,
  User,
  Youtube,
} from 'lucide-react';
import { BanterLoader } from '@/components/ui/banter-loader';
import {
  PublicProfile,
  ProfileMessage,
  templateOf,
  whatsappLink,
  socialHref,
} from '@/lib/public-profile';

export default function PublicProfileView({ uid }: { uid: string }) {
  const database = useDatabase();
  const { user } = useUser();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<ProfileMessage[]>([]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const [replies, setReplies] = useState<Record<string, string>>({});

  const isOwner = !!user && user.uid === uid;

  useEffect(() => {
    const off1 = onValue(
      ref(database, `publicProfiles/${uid}`),
      (snap) => {
        setProfile(snap.exists() ? snap.val() : null);
        setLoading(false);
      },
      () => setLoading(false),
    );
    const off2 = onValue(
      ref(database, `profileMessages/${uid}`),
      (snap) => {
        const val = snap.val() || {};
        const list = Object.entries<any>(val)
          .map(([id, v]) => ({ id, ...v }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setMessages(list);
      },
      () => setMessages([]),
    );
    return () => {
      off1();
      off2();
    };
  }, [database, uid]);

  const tpl = templateOf(profile?.template);
  const darkHero = profile?.template !== 'minimal';

  const socials = useMemo(
    () =>
      [
        { label: 'واتساب', href: whatsappLink(profile?.whatsapp), icon: MessageCircle },
        { label: 'فيسبوك', href: socialHref(profile?.facebook), icon: Facebook },
        { label: 'انستجرام', href: socialHref(profile?.instagram), icon: Instagram },
        { label: 'يوتيوب', href: socialHref(profile?.youtube), icon: Youtube },
        { label: 'تيك توك', href: socialHref(profile?.tiktok), icon: Music2 },
        { label: 'تيليجرام', href: socialHref(profile?.telegram), icon: Send },
        { label: 'إكس', href: socialHref(profile?.x), icon: Twitter },
        { label: 'الموقع', href: socialHref(profile?.website), icon: Globe },
      ].filter((s) => s.href),
    [profile],
  );

  const sendMessage = async () => {
    if (!message.trim() || sending) return;
    setSending(true);
    try {
      const saved = await push(ref(database, `profileMessages/${uid}`), {
        name: name.trim().slice(0, 80) || 'زائر',
        message: message.trim().slice(0, 1000),
        createdAt: serverTimestamp(),
      });
      // إشعار تيليجرام للإدارة — السيرفر بيتحقق من الرسالة بنفسه،
      // ولو فشل الإشعار الرسالة نفسها بتفضل واصلة عادي.
      if (saved.key) {
        void fetch('/api/telegram/profile-message', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ uid, messageId: saved.key }),
          keepalive: true,
        }).catch(() => {});
      }
      setMessage('');
      setSent(true);
      setTimeout(() => setSent(false), 4000);
    } catch {
      alert('تعذّر إرسال الرسالة، حاول تاني.');
    } finally {
      setSending(false);
    }
  };

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: profile?.name || 'الحضور', url });
        return;
      }
      throw new Error('no-share');
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch {}
    }
  };

  // صفحة لوحدها: تغطي الشل كله، والحقوق تحت بس.
  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-white" dir="rtl">
      {loading ? (
        <div className="flex h-full items-center justify-center">
          <BanterLoader label="جاري تحميل البروفايل..." />
        </div>
      ) : !profile ? (
        <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-600/10 text-blue-600">
            <User className="h-10 w-10" />
          </span>
          <h1 className="text-2xl font-black">صفحة البروفايل دي لسه مش جاهزة</h1>
          <p className="font-semibold text-slate-500">
            صاحب الحساب لسه ما فعّلش صفحته العامة على منصة الحضور.
          </p>
          <Link href="/" className="rounded-2xl bg-blue-600 px-6 py-3 font-black text-white">
            منصة الحضور
          </Link>
        </div>
      ) : (
        <div className="flex min-h-full flex-col">
          <header className={`${tpl.hero} relative overflow-hidden`}>
            <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-32 -right-16 h-80 w-80 rounded-full bg-white/10 blur-3xl" />
            <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center px-5 pb-24 pt-14 text-center">
              <span className={`relative block h-36 w-36 overflow-hidden rounded-full bg-white shadow-2xl ring-8 ${tpl.ring}`}>
                {profile.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.photoURL}
                    alt={profile.name || 'المعلم'}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-600 to-sky-400 text-white">
                    <User className="h-16 w-16" />
                  </span>
                )}
              </span>
              <h1
                className={`mt-6 flex flex-wrap items-center justify-center gap-2 text-3xl font-black sm:text-4xl ${
                  darkHero ? 'text-white' : 'text-slate-900 dark:text-white'
                }`}
              >
                {profile.name || 'معلم على منصة الحضور'}
                {profile.isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-500 px-3 py-1 text-xs font-black text-white shadow-lg">
                    <BadgeCheck className="h-4 w-4 fill-white text-sky-500" />
                    حساب موثّق
                  </span>
                )}
              </h1>
              {profile.description && (
                <p
                  className={`mt-3 max-w-xl whitespace-pre-line text-base font-semibold leading-relaxed ${
                    darkHero ? 'text-white/85' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {profile.description}
                </p>
              )}
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                {whatsappLink(profile.whatsapp) && (
                  <a
                    href={whatsappLink(profile.whatsapp)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-6 py-3 font-black text-white shadow-xl transition hover:brightness-110"
                  >
                    <MessageCircle className="h-5 w-5" />
                    تواصل واتساب
                  </a>
                )}
                <button
                  type="button"
                  onClick={share}
                  className={`inline-flex items-center gap-2 rounded-full px-6 py-3 font-black shadow-xl transition ${
                    darkHero
                      ? 'bg-white/15 text-white backdrop-blur hover:bg-white/25'
                      : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  }`}
                >
                  {copied ? <Check className="h-5 w-5" /> : <Share2 className="h-5 w-5" />}
                  {copied ? 'اتنسخ الرابط' : 'مشاركة الصفحة'}
                </button>
                {isOwner && (
                  <Link
                    href="/profile"
                    className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-black text-slate-900 shadow-xl"
                  >
                    تعديل صفحتي
                  </Link>
                )}
              </div>
            </div>
          </header>

          <main className="relative z-10 mx-auto -mt-14 w-full max-w-3xl flex-1 space-y-5 px-4 pb-10 sm:px-5">
            {socials.length > 0 && (
              <section className="rounded-[2rem] bg-white p-5 shadow-xl ring-1 ring-black/5 dark:bg-slate-900 dark:ring-white/10 sm:p-6">
                <h2 className="mb-4 text-lg font-black">وسائل التواصل</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {socials.map((s) => (
                    <a
                      key={s.label}
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex flex-col items-center gap-2 rounded-3xl px-3 py-4 font-black transition hover:-translate-y-0.5 ${tpl.soft}`}
                    >
                      <s.icon className="h-6 w-6" />
                      {s.label}
                    </a>
                  ))}
                </div>
              </section>
            )}

            <section className="rounded-[2rem] bg-white p-5 shadow-xl ring-1 ring-black/5 dark:bg-slate-900 dark:ring-white/10 sm:p-6">
              <h2 className="text-lg font-black">ابعت رسالة أو تعليق</h2>
              <p className="mt-1 text-sm font-semibold text-slate-500">
                رسالتك هتظهر هنا، وصاحب الصفحة يقدر يرد عليها.
              </p>
              <div className="mt-4 space-y-3">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="اسمك (اختياري)"
                  maxLength={80}
                  className="h-12 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 font-bold outline-none focus:ring-2 focus:ring-blue-500/40 dark:border-slate-700 dark:bg-slate-800"
                />
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="اكتب رسالتك…"
                  maxLength={1000}
                  rows={3}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 font-bold outline-none focus:ring-2 focus:ring-blue-500/40 dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  type="button"
                  onClick={sendMessage}
                  disabled={sending || !message.trim()}
                  className={`inline-flex h-12 items-center gap-2 rounded-2xl px-6 font-black shadow-lg transition disabled:opacity-50 ${tpl.accent}`}
                >
                  {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5 -scale-x-100" />}
                  إرسال
                </button>
                {sent && (
                  <p className="inline-flex items-center gap-1 font-black text-emerald-600">
                    <Check className="h-5 w-5" /> وصلت رسالتك
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-[2rem] bg-white p-5 shadow-xl ring-1 ring-black/5 dark:bg-slate-900 dark:ring-white/10 sm:p-6">
              <h2 className="mb-4 text-lg font-black">
                التعليقات والرسائل
                <span className={`ms-2 rounded-full px-3 py-1 text-xs ${tpl.soft}`}>
                  {messages.length}
                </span>
              </h2>
              {messages.length === 0 ? (
                <p className="py-6 text-center font-bold text-slate-400">
                  لسه مفيش رسائل — كن أول واحد يبعت.
                </p>
              ) : (
                <div className="space-y-4">
                  {messages.map((m) => (
                    <article
                      key={m.id}
                      className="rounded-3xl bg-slate-50 p-4 ring-1 ring-black/5 dark:bg-slate-800/60 dark:ring-white/5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-black">{m.name || 'زائر'}</p>
                        <span className="shrink-0 text-[11px] font-bold text-slate-400">
                          {m.createdAt
                            ? new Date(m.createdAt).toLocaleDateString('ar-EG')
                            : ''}
                        </span>
                      </div>
                      <p className="mt-1 whitespace-pre-line font-semibold leading-relaxed text-slate-600 dark:text-slate-300">
                        {m.message}
                      </p>
                      {m.reply && (
                        <div className={`mt-3 rounded-2xl p-3 ${tpl.soft}`}>
                          <p className="flex items-center gap-1 text-xs font-black">
                            رد {profile.name || 'صاحب الصفحة'}
                            {profile.isVerified && (
                              <BadgeCheck className="h-4 w-4 fill-sky-500 text-white" />
                            )}
                          </p>
                          <p className="mt-1 whitespace-pre-line font-semibold">{m.reply}</p>
                        </div>
                      )}
                      {isOwner && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <input
                            value={replies[m.id] ?? m.reply ?? ''}
                            onChange={(e) =>
                              setReplies((r) => ({ ...r, [m.id]: e.target.value }))
                            }
                            placeholder="اكتب ردك…"
                            maxLength={1000}
                            className="h-11 min-w-52 flex-1 rounded-2xl border border-slate-200 bg-white px-4 font-bold outline-none focus:ring-2 focus:ring-blue-500/40 dark:border-slate-700 dark:bg-slate-900"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const text = (replies[m.id] ?? '').trim();
                              if (!text) return;
                              await update(
                                ref(database, `profileMessages/${uid}/${m.id}`),
                                { reply: text.slice(0, 1000), repliedAt: serverTimestamp() },
                              );
                            }}
                            className={`h-11 rounded-2xl px-5 font-black ${tpl.accent}`}
                          >
                            رد
                          </button>
                          <button
                            type="button"
                            aria-label="حذف الرسالة"
                            onClick={() =>
                              remove(ref(database, `profileMessages/${uid}/${m.id}`))
                            }
                            className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/40"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </main>

          <footer className="pb-8 pt-2 text-center text-xs font-bold text-slate-400">
            جميع الحقوق محفوظة © {new Date().getFullYear()} لمنصة{' '}
            <Link href="/" className="font-black text-blue-600 dark:text-sky-400">
              الحضور
            </Link>{' '}
            — CybeNode
          </footer>
        </div>
      )}
    </div>
  );
}
