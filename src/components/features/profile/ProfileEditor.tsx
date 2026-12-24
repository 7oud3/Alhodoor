'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ref, onValue, update, remove, serverTimestamp } from 'firebase/database';
import { doc, onSnapshot } from 'firebase/firestore';
import { useDatabase, useFirestore, useUser } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import {
  BadgeCheck,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Trash2,
  User,
} from 'lucide-react';
import {
  PROFILE_TEMPLATES,
  ProfileMessage,
  ProfileTemplate,
  PublicProfile,
} from '@/lib/public-profile';

const FIELDS: { key: keyof PublicProfile; label: string; placeholder: string; dir?: string }[] = [
  { key: 'whatsapp', label: 'رقم الواتساب', placeholder: '01xxxxxxxxx', dir: 'ltr' },
  { key: 'facebook', label: 'فيسبوك', placeholder: 'رابط صفحتك على فيسبوك', dir: 'ltr' },
  { key: 'instagram', label: 'انستجرام', placeholder: 'رابط حسابك على انستجرام', dir: 'ltr' },
  { key: 'youtube', label: 'يوتيوب', placeholder: 'رابط قناتك على يوتيوب', dir: 'ltr' },
  { key: 'tiktok', label: 'تيك توك', placeholder: 'رابط حسابك على تيك توك', dir: 'ltr' },
  { key: 'telegram', label: 'تيليجرام', placeholder: 'رابط حسابك أو قناتك', dir: 'ltr' },
  { key: 'x', label: 'إكس (تويتر)', placeholder: 'رابط حسابك على إكس', dir: 'ltr' },
  { key: 'website', label: 'موقعك', placeholder: 'رابط موقعك', dir: 'ltr' },
];

export default function ProfileEditor() {
  const database = useDatabase();
  const firestore = useFirestore();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();
  const [form, setForm] = useState<PublicProfile>({ template: 'navy' });
  const [account, setAccount] = useState<any>(null);
  const [messages, setMessages] = useState<ProfileMessage[]>([]);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [profileExists, setProfileExists] = useState(false);
  const badgeSyncRef = useRef('');

  useEffect(() => {
    if (!user) return;
    const off1 = onValue(ref(database, `publicProfiles/${user.uid}`), (snap) => {
      setProfileExists(snap.exists());
      if (snap.exists()) setForm((f) => ({ ...f, ...snap.val() }));
    });
    const off2 = onValue(ref(database, `profileMessages/${user.uid}`), (snap) => {
      const val = snap.val() || {};
      setMessages(
        Object.entries<any>(val)
          .map(([id, v]) => ({ id, ...v }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
      );
    });
    const off3 = onSnapshot(doc(firestore, 'users', user.uid), (snap) => {
      if (snap.exists()) setAccount(snap.data());
    });
    return () => {
      off1();
      off2();
      off3();
    };
  }, [database, firestore, user]);

  // علامة التوثيق مصدرها حساب Firestore، وصفحة البروفايل بتقرأ من RTDB.
  // لو الصفحة موجودة والعلامة مش متزامنة، زامنها تلقائياً (قواعد RTDB
  // بتسمح لصاحب الصفحة بس لو القيمة مطابقة لسجل verifiedUsers بتاع الإدارة،
  // أو لو حسابه من حسابات الإدارة).
  useEffect(() => {
    if (!user || !account || !profileExists) return;
    const accountVerified = !!account.isVerified;
    if (!!form.isVerified === accountVerified) return;
    const signature = `${user.uid}:${accountVerified}`;
    if (badgeSyncRef.current === signature) return;
    badgeSyncRef.current = signature;
    update(ref(database, `publicProfiles/${user.uid}`), {
      isVerified: accountVerified,
    }).catch(() => {});
  }, [database, user, account, profileExists, form.isVerified]);

  if (isUserLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-9 w-9 animate-spin text-primary" />
      </div>
    );
  }
  if (!user) {
    return (
      <div className="app-card p-8 text-center">
        <p className="font-black">سجّل دخولك الأول عشان تعمل صفحة البروفايل بتاعتك.</p>
        <Link
          href="/login"
          className="mt-4 inline-block rounded-2xl bg-blue-600 px-6 py-3 font-black text-white"
        >
          تسجيل الدخول
        </Link>
      </div>
    );
  }

  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/u/${user.uid}`
      : `/u/${user.uid}`;
  const photoURL = account?.photoURL || user.photoURL || form.photoURL || '';
  const verified = account ? !!account.isVerified : !!form.isVerified;

  const save = async () => {
    setSaving(true);
    try {
      const data: Record<string, any> = {
        name: (form.name || account?.displayName || user.displayName || '').trim().slice(0, 80),
        description: (form.description || '').trim().slice(0, 500),
        // صورة المعاينة هي صورة الحساب اللي رفعها المستخدم
        photoURL,
        template: form.template || 'navy',
        updatedAt: serverTimestamp(),
      };
      for (const f of FIELDS) {
        data[f.key] = String((form as any)[f.key] || '').trim().slice(0, 300);
      }
      await update(ref(database, `publicProfiles/${user.uid}`), data);
      // مزامنة علامة التوثيق لصفحة البروفايل: قواعد RTDB بتقبلها من صاحب
      // الصفحة لو مطابقة لسجل الإدارة verifiedUsers، ومن حسابات الإدارة دايماً.
      // كده اللي اتوثق قبل ما يعمل صفحته تظهر علامته أول ما يحفظها.
      badgeSyncRef.current = '';
      await update(ref(database, `publicProfiles/${user.uid}`), {
        isVerified: verified,
      }).catch(() => {});
      toast({ title: 'اتحفظت صفحة البروفايل', description: 'رابطك العام جاهز للمشاركة.' });
    } catch {
      toast({ variant: 'destructive', title: 'تعذّر الحفظ، حاول تاني' });
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'h-12 w-full rounded-2xl border border-border bg-background px-4 font-bold outline-none focus:ring-2 focus:ring-primary/30';

  return (
    <div className="space-y-5">
      <section className="app-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="block h-20 w-20 overflow-hidden rounded-full bg-gradient-to-br from-blue-600 to-sky-400 text-white shadow-lg ring-4 ring-blue-500/20">
            {photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photoURL} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              <span className="flex h-full w-full items-center justify-center">
                <User className="h-10 w-10" />
              </span>
            )}
          </span>
          <div className="min-w-52 flex-1">
            <h2 className="flex items-center gap-2 text-xl font-black">
              صفحة البروفايل العامة
              {verified && <BadgeCheck className="h-5 w-5 fill-sky-500 text-white" />}
            </h2>
            <p className="mt-1 text-sm font-semibold text-muted-foreground">
              دي صفحتك اللي أي حد يفتح رابطها يشوف اسمك ووصفك وصورتك ووسائل
              تواصلك، ويقدر يبعتلك رسالة. الصورة بتتاخد من صورة حسابك.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-primary/5 p-3">
          <span className="min-w-0 flex-1 truncate font-bold" dir="ltr">
            {publicUrl}
          </span>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(publicUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
              } catch {}
            }}
            className="inline-flex h-10 items-center gap-1 rounded-xl bg-blue-600 px-4 font-black text-white"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'اتنسخ' : 'نسخ الرابط'}
          </button>
          <Link
            href={`/u/${user.uid}`}
            target="_blank"
            className="inline-flex h-10 items-center gap-1 rounded-xl border border-border bg-card px-4 font-black"
          >
            <ExternalLink className="h-4 w-4" />
            فتح الصفحة
          </Link>
        </div>

        <label className="block space-y-1.5">
          <span className="font-black">الاسم اللي يظهر في الصفحة والمعاينة</span>
          <input
            value={form.name || ''}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={account?.displayName || user.displayName || 'اسمك'}
            maxLength={80}
            className={inputCls}
          />
        </label>
        <label className="block space-y-1.5">
          <span className="font-black">الوصف</span>
          <textarea
            value={form.description || ''}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="اكتب نبذة عنك: المادة، المراحل، خبرتك…"
            maxLength={500}
            rows={3}
            className="w-full rounded-2xl border border-border bg-background px-4 py-3 font-bold outline-none focus:ring-2 focus:ring-primary/30"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <label key={f.key} className="block space-y-1.5">
              <span className="font-black">{f.label}</span>
              <input
                value={String((form as any)[f.key] || '')}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                placeholder={f.placeholder}
                dir={f.dir}
                maxLength={300}
                className={`${inputCls} text-left`}
              />
            </label>
          ))}
        </div>

        <div className="space-y-2">
          <p className="font-black">قالب عرض الصفحة</p>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {PROFILE_TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setForm({ ...form, template: t.id as ProfileTemplate })}
                className={`overflow-hidden rounded-3xl text-center ring-2 transition ${
                  form.template === t.id ? 'ring-blue-500' : 'ring-transparent hover:ring-slate-300'
                }`}
              >
                <span className={`block h-16 ${t.hero}`} />
                <span className="block bg-card py-2 text-xs font-black">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="inline-flex h-12 items-center gap-2 rounded-2xl bg-blue-600 px-8 font-black text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-500 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-5 w-5 animate-spin" />}
          حفظ ونشر الصفحة
        </button>
      </section>

      <section className="app-card space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-black">
          رسائل وتعليقات صفحتك
          <span className="ms-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-black text-primary">
            {messages.length}
          </span>
        </h2>
        {messages.length === 0 ? (
          <p className="py-4 text-center font-bold text-muted-foreground">
            لسه مفيش رسائل على صفحتك.
          </p>
        ) : (
          messages.map((m) => (
            <article key={m.id} className="rounded-3xl bg-muted/50 p-4">
              <p className="font-black">{m.name || 'زائر'}</p>
              <p className="mt-1 whitespace-pre-line font-semibold text-muted-foreground">
                {m.message}
              </p>
              {m.reply && (
                <p className="mt-2 rounded-2xl bg-primary/5 p-3 font-semibold">
                  <span className="font-black text-primary">ردك: </span>
                  {m.reply}
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  value={replies[m.id] ?? m.reply ?? ''}
                  onChange={(e) => setReplies((r) => ({ ...r, [m.id]: e.target.value }))}
                  placeholder="اكتب ردك…"
                  maxLength={1000}
                  className="h-11 min-w-52 flex-1 rounded-2xl border border-border bg-background px-4 font-bold outline-none focus:ring-2 focus:ring-primary/30"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const text = (replies[m.id] ?? '').trim();
                    if (!text) return;
                    await update(ref(database, `profileMessages/${user.uid}/${m.id}`), {
                      reply: text.slice(0, 1000),
                      repliedAt: serverTimestamp(),
                    });
                    toast({ title: 'اتنشر ردك على صفحتك' });
                  }}
                  className="h-11 rounded-2xl bg-blue-600 px-5 font-black text-white"
                >
                  رد
                </button>
                <button
                  type="button"
                  aria-label="حذف الرسالة"
                  onClick={() => remove(ref(database, `profileMessages/${user.uid}/${m.id}`))}
                  className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/40"
                >
                  <Trash2 className="h-5 w-5" />
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
