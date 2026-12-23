'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

import { fetchBlogPageBySlug, type BlogEntry } from '@/lib/blog';
import { BlogArticle } from '@/components/features/blog/BlogArticle';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export default function StaticBlogPage() {
  const params = useParams();
  const slug = decodeURIComponent(String(params?.slug || ''));
  const [page, setPage] = useState<BlogEntry | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetchBlogPageBySlug(slug)
      .then(setPage)
      .catch(() => setPage(null))
      .finally(() => setDone(true));
  }, [slug]);

  if (!done) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-14" dir="rtl">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-96 rounded-[2rem]" />
      </div>
    );
  }
  if (!page) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center" dir="rtl">
        <p className="text-2xl font-black">الصفحة مش موجودة</p>
        <Button asChild className="mt-6 h-12 rounded-xl px-8 font-black">
          <Link href="/">رجوع للرئيسية</Link>
        </Button>
      </div>
    );
  }
  return <BlogArticle entry={page} backHref="/" backLabel="الرئيسية" />;
}
