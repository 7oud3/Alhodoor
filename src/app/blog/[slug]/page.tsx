'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

import { fetchBlogPostBySlug, type BlogEntry } from '@/lib/blog';
import { BlogArticle } from '@/components/features/blog/BlogArticle';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export default function BlogPostPage() {
  const params = useParams();
  const slug = decodeURIComponent(String(params?.slug || ''));
  const [post, setPost] = useState<BlogEntry | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetchBlogPostBySlug(slug)
      .then(setPost)
      .catch(() => setPost(null))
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
  if (!post) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center" dir="rtl">
        <p className="text-2xl font-black">المقال مش موجود</p>
        <Button asChild className="mt-6 h-12 rounded-xl px-8 font-black">
          <Link href="/blog">رجوع للمدونة</Link>
        </Button>
      </div>
    );
  }
  return <BlogArticle entry={post} backHref="/blog" backLabel="المدونة" />;
}
