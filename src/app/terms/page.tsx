'use client';

import { useEffect, useState } from 'react';
import { fetchBlogPageBySlug, type BlogEntry } from '@/lib/blog';
import { BlogArticle } from '@/components/features/blog/BlogArticle';
import { Skeleton } from '@/components/ui/skeleton';

/** الصفحة الثابتة من مدونة الحضور (JSON بلوجر) معروضة داخل المنصة بتنسيقها. */
export default function Page() {
  const [page, setPage] = useState<BlogEntry | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    fetchBlogPageBySlug('terms-conditions')
      .then(setPage)
      .catch(() => setPage(null))
      .finally(() => setDone(true));
  }, []);
  if (!done) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-14" dir="rtl">
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-96 rounded-[2rem]" />
      </div>
    );
  }
  if (!page) return <p className="py-20 text-center font-black" dir="rtl">الصفحة غير متاحة حالياً.</p>;
  return <BlogArticle entry={page} backHref="/" backLabel="الرئيسية" />;
}
