'use client';

import { useEffect, useState } from 'react';
import { fetchBlogPageBySlug, type BlogEntry } from '@/lib/blog';
import { BlogArticle } from '@/components/features/blog/BlogArticle';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { CheckCircle2, Loader2, Send } from 'lucide-react';

/** صفحة تواصل معنا: محتوى المدونة + نموذج رسائل بيشتغل بمتغير CONTACT_TOKEN على السيرفر. */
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
    <div dir="rtl">
      {!done ? (
        <div className="mx-auto max-w-4xl space-y-4 px-4 py-14">
          <Skeleton className="h-12 w-2/3" /><Skeleton className="h-64 rounded-[2rem]" />
        </div>
      ) : page ? (
        <BlogArticle entry={page} backHref="/" backLabel="الرئيسية" />
      ) : null}

      <section className="mx-auto w-full max-w-4xl px-4 pb-16">
        <div className="app-card rounded-[2rem] p-6 sm:p-8">
          <h2 className="text-2xl font-black">ابعت لنا رسالة</h2>
          <p className="mt-1 font-semibold text-muted-foreground">هنرد عليك على البريد أو رقم الهاتف اللي تكتبه.</p>
          {sent ? (
            <p className="mt-6 flex items-center gap-2 rounded-2xl bg-emerald-500/10 p-4 font-black text-emerald-600">
              <CheckCircle2 className="h-5 w-5" /> وصلت رسالتك، شكراً لتواصلك معنا.
            </p>
          ) : (
            <form onSubmit={submit} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label>الاسم</Label><Input required value={form.name} onChange={set('name')} className="h-12 rounded-xl" placeholder="اسمك" /></div>
              <div className="space-y-2"><Label>البريد الإلكتروني</Label><Input type="email" value={form.email} onChange={set('email')} className="h-12 rounded-xl" dir="ltr" placeholder="name@mail.com" /></div>
              <div className="space-y-2"><Label>رقم الهاتف / واتساب</Label><Input value={form.phone} onChange={set('phone')} className="h-12 rounded-xl" dir="ltr" placeholder="01xxxxxxxxx" /></div>
              <div className="space-y-2"><Label>الموضوع</Label><Input value={form.subject} onChange={set('subject')} className="h-12 rounded-xl" placeholder="موضوع الرسالة" /></div>
              <div className="space-y-2 sm:col-span-2"><Label>الرسالة</Label><Textarea required value={form.message} onChange={set('message')} className="min-h-36 rounded-xl" placeholder="اكتب رسالتك هنا…" /></div>
              <input type="text" value={form.website} onChange={set('website')} className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
              {error && <p className="rounded-2xl bg-destructive/10 p-4 font-black text-destructive sm:col-span-2">{error}</p>}
              <Button type="submit" disabled={sending} className="h-12 rounded-xl font-black sm:col-span-2">
                {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />} إرسال الرسالة
              </Button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
