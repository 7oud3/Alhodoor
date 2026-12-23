'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, Calendar, Newspaper, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { fetchBlogPosts, type BlogEntry } from '@/lib/blog';

/** مقالات المدونة داخل المنصة، بتتحدث لحظياً كل دقيقة والصفحة ظاهرة. */
export default function BlogFeed() {
  const [posts, setPosts] = useState<BlogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const load = () => fetchBlogPosts(9)
      .then((p) => { if (alive) setPosts(p); })
      .catch(() => {})
      .finally(() => { if (alive) setIsLoading(false); });
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 60000);
    const onVisible = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, []);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <Loader2 className="h-10 w-10 animate-spin text-primary/30" />
        <p className="font-bold text-slate-400">جاري تحميل آخر مقالات المدونة...</p>
      </div>
    );
  }
  if (posts.length === 0) return null;

  return (
    <section className="space-y-8 animate-in fade-in duration-1000">
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-indigo-500/10 p-3 text-indigo-600"><Newspaper className="h-6 w-6" /></div>
          <div>
            <h2 className="text-2xl font-black text-slate-800 dark:text-white">مدونة الحضور</h2>
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">آخر الأخبار والمقالات التعليمية</p>
          </div>
        </div>
        <Link href="/blog" className="group flex items-center gap-2 text-sm font-black text-primary hover:underline">
          كل المقالات <ArrowRight className="h-4 w-4 rotate-180 transition-transform group-hover:-translate-x-1" />
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <Link key={post.id} href={`/blog/${post.slug}`} className="group block">
            <Card className="flex h-full flex-col overflow-hidden rounded-[2rem] border-0 bg-white shadow-lg transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl dark:bg-slate-900">
              {post.thumbnail && (
                <div className="relative aspect-video overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={post.thumbnail} alt={post.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" loading="lazy" />
                  <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/60 to-transparent p-4 opacity-0 transition-opacity group-hover:opacity-100">
                    <Badge className="border-0 bg-white/20 font-bold text-white backdrop-blur-md">قراءة المزيد</Badge>
                  </div>
                </div>
              )}
              <CardContent className="flex flex-grow flex-col gap-3 p-6">
                <div className="flex items-center gap-2 text-[10px] font-black uppercase text-slate-400">
                  <Calendar className="h-3 w-3" />
                  {post.published ? new Date(post.published).toLocaleDateString('ar-EG-u-nu-latn', { year: 'numeric', month: 'long', day: 'numeric' }) : ''}
                </div>
                <h3 className="line-clamp-2 text-lg font-black leading-tight text-slate-800 transition-colors group-hover:text-primary dark:text-white">{post.title}</h3>
                <p className="line-clamp-3 flex-1 text-xs font-semibold leading-relaxed text-slate-500 dark:text-slate-400">{post.summary}…</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}
