'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarDays, Newspaper } from 'lucide-react';

import { fetchBlogPosts, type BlogEntry } from '@/lib/blog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

export default function BlogPage() {
  const [posts, setPosts] = useState<BlogEntry[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () => fetchBlogPosts(20).then((p) => { if (alive) { setPosts(p); setError(false); } }).catch(() => { if (alive) setError(true); });
    load();
    // تحديث لحظي: كل 30 ثانية والصفحة ظاهرة، وفوراً عند الرجوع للتبويب
    const timer = setInterval(() => { if (!document.hidden) load(); }, 30000);
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('focus', onVisible); };
  }, []);

  return (
    <div className="min-h-screen bg-background font-body text-foreground" dir="rtl">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/favicon.svg" alt="الحضور" className="h-11 w-11 rounded-2xl shadow-lg" />
            <span className="text-2xl font-black tracking-tight">الحضور</span>
          </Link>
          <Button asChild className="mr-auto h-11 rounded-xl px-5 font-black shadow-lg shadow-primary/25">
            <Link href="/dashboard">لوحة التحكم <ArrowLeft className="h-4 w-4" /></Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-black text-primary">
            <Newspaper className="h-4 w-4" /> مدونة الحضور
          </span>
          <h1 className="mt-5 text-4xl font-black sm:text-5xl">مقالات وشروحات المنصة</h1>
          <p className="mx-auto mt-3 max-w-2xl font-semibold text-muted-foreground">
            نفس محتوى مدونتنا، معروض هنا داخل المنصة بشكل متناسق.
          </p>
        </div>

        {error && (
          <p className="mx-auto mt-12 max-w-xl rounded-3xl border border-border bg-card p-8 text-center font-bold text-muted-foreground">
            تعذّر تحميل مقالات المدونة دلوقتي، جرّب تاني بعد شوية.
          </p>
        )}

        {!posts && !error && (
          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-72 rounded-[2rem]" />
            ))}
          </div>
        )}

        {posts && posts.length === 0 && (
          <p className="mx-auto mt-12 max-w-xl rounded-3xl border border-border bg-card p-8 text-center font-bold text-muted-foreground">
            لسه مفيش مقالات منشورة.
          </p>
        )}

        {posts && posts.length > 0 && (
          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <Link key={post.id} href={`/blog/${post.slug}`} className="app-card app-card-hover flex flex-col overflow-hidden">
                {post.thumbnail && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.thumbnail} alt={post.title} className="aspect-[16/10] w-full cursor-zoom-in object-cover object-center transition duration-300 hover:scale-[1.03]" loading="lazy" />
                )}
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex flex-wrap gap-1.5">
                    {post.labels.map((label) => (
                      <Badge key={label} variant="secondary" className="rounded-lg font-black">{label}</Badge>
                    ))}
                  </div>
                  <h2 className="mt-3 text-xl font-black leading-snug">{post.title}</h2>
                  <p className="mt-2 flex-1 font-semibold leading-relaxed text-muted-foreground">{post.summary}…</p>
                  <p className="mt-4 flex items-center gap-1.5 text-sm font-black text-primary">
                    <CalendarDays className="h-4 w-4" />
                    {post.published
                      ? new Date(post.published).toLocaleDateString('ar-EG-u-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' })
                      : ''}
                    <span className="mr-auto inline-flex items-center gap-1">اقرأ المقال <ArrowLeft className="h-4 w-4" /></span>
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
