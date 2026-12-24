import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';

async function fetchEntry(kind: 'posts' | 'pages', slug: string) {
  try {
    const res = await fetch(
      `https://alhodoor.blogspot.com/feeds/${kind}/default?alt=json&max-results=500`,
      { headers: { 'User-Agent': 'Alhodoor/1.0' }, next: { revalidate: 3600 } },
    );
    if (!res.ok) return null;
    const data = await res.json();
    for (const entry of data?.feed?.entry || []) {
      const alternate = (entry.link || []).find((l: any) => l.rel === 'alternate')?.href || '';
      const entrySlug = decodeURIComponent(new URL(alternate).pathname.split('/').filter(Boolean).pop() || '').replace(/\.html$/, '');
      if (entrySlug === slug) {
        const html = entry.content?.$t || entry.summary?.$t || '';
        const summary = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
        const thumb = entry['media$thumbnail']?.url || html.match(/<img[^>]+src="([^"]+)"/i)?.[1] || null;
        return { title: entry.title?.$t || '', summary, thumb };
      }
    }
  } catch {}
  return null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const entry = await fetchEntry('pages', decoded);
  if (!entry) return { robots: { index: false, follow: false } };
  const meta = pageMetadata(entry.title, entry.summary || entry.title, '/pages/' + encodeURIComponent(decoded));
  if (entry.thumb) {
    meta.openGraph = { ...meta.openGraph, images: [{ url: entry.thumb, alt: entry.title }] };
    meta.twitter = { ...meta.twitter, images: [entry.thumb] };
  }
  return meta;
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
