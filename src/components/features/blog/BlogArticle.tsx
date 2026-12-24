'use client';

import Link from 'next/link';
import { ArrowRight, CalendarDays, Tag } from 'lucide-react';
import type { BlogEntry } from '@/lib/blog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import SiteFooter from '@/components/layout/SiteFooter';

/** عرض محتوى المدونة بنفس المكتوب لكن بـCSS المنصة. */
export function BlogContent({ html }: { html: string }) {
  return (
    <div
      dir="rtl" className="blog-content space-y-4 text-right leading-[1.95] text-foreground/90 [overflow-wrap:anywhere] [&_p]:leading-[1.95] [&_ul]:space-y-2 [&_ol]:space-y-2 [&_li]:leading-[1.9] [&_a]:break-all [&_h1]:leading-snug [&_h2]:leading-snug [&_h3]:leading-snug [&_div]:clear-both [&_span]:[unicode-bidi:plaintext] [&_a]:font-bold [&_a]:text-primary [&_a]:underline [&_blockquote]:rounded-2xl [&_blockquote]:border-r-4 [&_blockquote]:border-primary [&_blockquote]:bg-muted/60 [&_blockquote]:p-4 [&_h1]:pt-4 [&_h1]:text-3xl [&_h1]:font-black [&_h2]:pt-4 [&_h2]:text-2xl [&_h2]:font-black [&_h3]:pt-3 [&_h3]:text-xl [&_h3]:font-black [&_img]:mx-auto [&_img]:aspect-[16/10] [&_img]:w-full [&_img]:cursor-zoom-in [&_img]:rounded-3xl [&_img]:object-cover [&_img]:shadow-lg [&_li]:mr-5 [&_li]:list-disc [&_ol_li]:list-decimal [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-border [&_td]:p-2.5 [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:p-2.5 [&_th]:font-black"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function BlogArticle({ entry, backHref, backLabel }: { entry: BlogEntry; backHref: string; backLabel: string }) {
  const date = entry.published
    ? new Date(entry.published).toLocaleDateString('ar-EG-u-nu-latn', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';
  return (
    <div className="min-h-screen bg-background font-body text-foreground" dir="rtl">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] w-full max-w-5xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/favicon.svg" alt="الحضور" className="h-11 w-11 rounded-2xl shadow-lg" />
            <span className="text-2xl font-black tracking-tight">الحضور</span>
          </Link>
          <Button asChild variant="outline" className="mr-auto h-11 rounded-xl px-5 font-black">
            <Link href={backHref}>
              <ArrowRight className="h-4 w-4" /> {backLabel}
            </Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <article className="app-card p-6 sm:p-10">
          <h1 className="text-3xl font-black leading-tight sm:text-4xl">{entry.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-3 border-b border-border/60 pb-6">
            {date && (
              <span className="inline-flex items-center gap-1.5 font-bold text-muted-foreground">
                <CalendarDays className="h-4 w-4 text-primary" /> {date}
              </span>
            )}
            {entry.labels.map((label) => (
              <Badge key={label} variant="secondary" className="rounded-lg font-black">
                <Tag className="h-3.5 w-3.5" /> {label}
              </Badge>
            ))}
          </div>
          <div className="pt-6">
            <BlogContent html={entry.contentHtml} />
          </div>
        </article>
        <div className="mt-8 text-center">
          <Button asChild className="h-13 rounded-2xl px-9 py-3.5 text-base font-black shadow-lg shadow-primary/25">
            <Link href="/signup">ابدأ استخدام المنصة مجاناً</Link>
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
