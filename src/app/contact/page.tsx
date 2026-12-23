'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchBlogPageBySlug, type BlogEntry } from '@/lib/blog';
import { BlogArticle } from '@/components/features/blog/BlogArticle';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Headset,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

/** صفحة تواصل معنا: هيرو + قنوات تواصل + نموذج رسائل (CONTACT_TOKEN على السيرفر). */

const WHATSAPP_NUMBER = '201550729858';
const SUBJECTS = ['استفسار عام', 'مشكلة تقنية', 'الباقات والدفع', 'اقتراح تطوير', 'شراكة'];

const inputClass =
  'h-12 rounded-2xl border-border/70 bg-background/60 px-4 text-base font-semibold shadow-none transition focus-visible:border-primary/50 focus-visible:ring-4 focus-visible:ring-primary/10';

export default function Page() {
  const [page, setPage] = useState<BlogEntry | null>(null);
  const [done, setDone] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '', website: '' });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchBlogPageBySlug('contact-us').then(setPage).catch(() => setPage(null)).finally(() => setDone(true));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true); setError('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'تعذّر الإرسال.');
      setSent(true);
    } catch (err: any) {
      setError(err?.message || 'تعذّر الإرسال، جرّب تاني.');
    } finally { setSending(false); }
  }

  const set = (k: string) => (e: any) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div dir="rtl" className="overflow-x-clip">
      {/* ===== الهيرو ===== */}
      <section className="relative overflow-hidden bg-[hsl(var(--navy-950))] text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -top-32 start-1/4 h-80 w-80 rounded-full bg-sky-500/25 blur-3xl" />
          <div className="absolute -bottom-40 end-0 h-96 w-96 rounded-full bg-blue-600/25 blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.14)_1px,transparent_0)] bg-[size:26px_26px] opacity-40" />
        </div>
        <div className="relative mx-auto w-full max-w-6xl px-4 pb-28 pt-14 sm:pt-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-black backdrop-blur">
            <Headset className="h-4 w-4 text-sky-300" /> فريق الحضور في خدمتك
          </span>
          <h1 className="mt-6 max-w-2xl text-4xl font-black leading-[1.25] sm:text-5xl sm:leading-[1.2]">
            تواصل معنا،
            <span className="bg-gradient-to-l from-sky-300 to-blue-400 bg-clip-text text-transparent"> وإحنا هنساعدك</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base font-semibold leading-8 text-blue-100/90 sm:text-lg">
            عندك سؤال عن المنصة؟ مشكلة في حسابك؟ أو اقتراح يطوّر الحضور؟
            ابعت لنا رسالة من النموذج أو كلّمنا واتساب، وهنرد عليك في أقرب وقت.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3 text-sm font-black">
            <span className="inline-flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-2.5 backdrop-blur">
              <Clock3 className="h-4 w-4 text-sky-300" /> رد سريع في أيام العمل
            </span>
            <span className="inline-flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-2.5 backdrop-blur">
              <ShieldCheck className="h-4 w-4 text-sky-300" /> بياناتك في أمان ومش بتتشارك
            </span>
          </div>
        </div>
      </section>

      {/* ===== القنوات + النموذج ===== */}
      <section className="relative mx-auto w-full max-w-6xl px-4 pb-16">
        <div className="-mt-16 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {/* قنوات التواصل */}
          <div className="space-y-5">
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noreferrer"
              className="group block rounded-[2rem] border border-emerald-500/25 bg-card p-6 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)]"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <MessageCircle className="h-7 w-7" />
              </span>
              <h2 className="mt-4 text-xl font-black">واتساب الدعم</h2>
              <p className="mt-1 font-semibold leading-7 text-muted-foreground">
                أسرع طريقة للتواصل، خصوصاً في مشاكل الدفع والحساب.
              </p>
              <p dir="ltr" className="mt-3 text-start text-lg font-black tracking-wide">0155 072 9858</p>
              <span className="mt-3 inline-flex items-center gap-1.5 font-black text-emerald-600 dark:text-emerald-400">
                ابدأ المحادثة
                <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-1" />
              </span>
            </a>

            <div className="rounded-[2rem] border border-border/60 bg-card p-6 shadow-[var(--shadow-card)]">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Mail className="h-7 w-7" />
              </span>
              <h2 className="mt-4 text-xl font-black">رسالة من الموقع</h2>
              <p className="mt-1 font-semibold leading-7 text-muted-foreground">
                املأ النموذج وهنرد عليك على البريد الإلكتروني أو رقم الهاتف اللي تكتبه.
                اكتب تفاصيل المشكلة واسم حسابك عشان نساعدك أسرع.
              </p>
              <ul className="mt-4 space-y-2.5 font-bold text-muted-foreground">
                {['مشاكل تسجيل الدخول والحساب', 'الباقات والدفع والمحفظة', 'اقتراحات وأفكار جديدة للمنصة'].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-sky-500" /> {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-l from-[hsl(var(--navy-900))] to-blue-700 p-6 text-white shadow-[var(--shadow-card)]">
              <Sparkles aria-hidden className="absolute -end-4 -top-4 h-28 w-28 text-white/10" />
              <h2 className="relative text-xl font-black">لسه مابدأتش مع الحضور؟</h2>
              <p className="relative mt-1 font-semibold leading-7 text-blue-100/90">
                أنشئ حسابك مجاناً وجرّب كل مميزات المنصة بنفسك.
              </p>
              <Button asChild className="relative mt-4 h-11 rounded-2xl bg-white px-5 font-black text-blue-800 hover:bg-blue-50">
                <Link href="/signup">إنشاء حساب مجاني</Link>
              </Button>
            </div>
          </div>

          {/* النموذج */}
          <div className="h-fit rounded-[2rem] border border-border/60 bg-card p-6 shadow-[var(--shadow-card)] sm:p-8">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-lg shadow-blue-600/25">
                <Send className="h-7 w-7 -scale-x-100" />
              </span>
              <div>
                <h2 className="text-2xl font-black">ابعت لنا رسالة</h2>
                <p className="mt-1 font-semibold text-muted-foreground">الحقول اللي عليها نجمة مطلوبة.</p>
              </div>
            </div>

            {sent ? (
              <div className="mt-8 rounded-[1.75rem] border border-emerald-500/25 bg-emerald-500/10 p-8 text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
                  <CheckCircle2 className="h-9 w-9" />
                </span>
                <h3 className="mt-4 text-2xl font-black text-emerald-700 dark:text-emerald-300">وصلت رسالتك بنجاح</h3>
                <p className="mx-auto mt-2 max-w-md font-semibold leading-7 text-muted-foreground">
                  شكراً لتواصلك معنا، هنرد عليك على البريد أو رقم الهاتف اللي كتبته في أقرب وقت.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-6 h-11 rounded-2xl px-5 font-black"
                  onClick={() => { setSent(false); setForm({ name: '', email: '', phone: '', subject: '', message: '', website: '' }); }}
                >
                  إرسال رسالة تانية
                </Button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-7 grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="contact-name" className="font-black">الاسم <span className="text-destructive">*</span></Label>
                  <Input id="contact-name" required value={form.name} onChange={set('name')} className={inputClass} placeholder="اسمك بالكامل" autoComplete="name" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-email" className="font-black">البريد الإلكتروني</Label>
                  <Input id="contact-email" type="email" value={form.email} onChange={set('email')} className={`${inputClass} text-start`} dir="ltr" placeholder="name@mail.com" autoComplete="email" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-phone" className="font-black">رقم الهاتف / واتساب</Label>
                  <Input id="contact-phone" value={form.phone} onChange={set('phone')} className={`${inputClass} text-start`} dir="ltr" placeholder="01xxxxxxxxx" autoComplete="tel" inputMode="tel" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-subject" className="font-black">الموضوع</Label>
                  <Input id="contact-subject" value={form.subject} onChange={set('subject')} className={inputClass} placeholder="موضوع الرسالة" />
                </div>
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  {SUBJECTS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, subject: s }))}
                      className={`rounded-full border px-4 py-2 text-sm font-black transition ${
                        form.subject === s
                          ? 'border-primary bg-primary text-primary-foreground shadow-md shadow-primary/25'
                          : 'border-border bg-background/60 text-muted-foreground hover:border-primary/40 hover:text-foreground'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="contact-message" className="font-black">الرسالة <span className="text-destructive">*</span></Label>
                    <span className="text-xs font-bold text-muted-foreground">{form.message.length} حرف</span>
                  </div>
                  <Textarea
                    id="contact-message"
                    required
                    value={form.message}
                    onChange={set('message')}
                    className="min-h-40 resize-y rounded-2xl border-border/70 bg-background/60 px-4 py-3 text-base font-semibold leading-7 shadow-none transition focus-visible:border-primary/50 focus-visible:ring-4 focus-visible:ring-primary/10"
                    placeholder="اكتب رسالتك هنا بالتفصيل…"
                  />
                </div>
                <input type="text" value={form.website} onChange={set('website')} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
                {error && (
                  <p role="alert" className="rounded-2xl border border-destructive/25 bg-destructive/10 p-4 font-black text-destructive sm:col-span-2">
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  disabled={sending}
                  className="rounded-2xl bg-gradient-to-l from-blue-700 to-sky-500 py-3.5 text-base font-black text-white shadow-lg shadow-blue-600/25 transition hover:brightness-110 disabled:opacity-70 sm:col-span-2"
                >
                  {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5 -scale-x-100" />}
                  {sending ? 'جاري الإرسال…' : 'إرسال الرسالة'}
                </Button>
                <p className="text-center text-sm font-semibold text-muted-foreground sm:col-span-2">
                  بإرسال الرسالة أنت توافق على{' '}
                  <Link href="/privacy" className="font-black text-primary underline-offset-4 hover:underline">سياسة الخصوصية</Link>
                  {' '}و
                  <Link href="/terms" className="font-black text-primary underline-offset-4 hover:underline">اتفاقية الاستخدام</Link>.
                </p>
              </form>
            )}
          </div>
        </div>

        {/* محتوى صفحة التواصل من المدونة */}
        {!done ? (
          <div className="mx-auto mt-12 max-w-4xl space-y-4">
            <Skeleton className="h-10 w-1/2" /><Skeleton className="h-48 rounded-[2rem]" />
          </div>
        ) : page ? (
          <div className="mt-4">
            <BlogArticle entry={page} backHref="/" backLabel="الرئيسية" />
          </div>
        ) : null}
      </section>
    </div>
  );
}
