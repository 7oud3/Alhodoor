/**
 * مدونة الحضور من JSON بلوجر (blog.alhodoor.site) وتتعرض داخل المنصة
 * بنفس المحتوى المكتوب لكن بـCSS المنصة، زي نظام NodeLink.
 */

export interface BlogEntry {
  id: string;
  title: string;
  slug: string;
  url: string;
  published: string;
  updated: string;
  contentHtml: string;
  summary: string;
  thumbnail: string | null;
  labels: string[];
}

function slugFromUrl(url: string): string {
  try {
    const path = new URL(url).pathname;
    return decodeURIComponent(path.split('/').filter(Boolean).pop() || '').replace(/\.html$/, '');
  } catch {
    return '';
  }
}

/** تنضيف HTML المدونة من السكريبتات والخصائص الخطرة قبل العرض. */
export function sanitizeBlogHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/\son\w+='[^']*'/gi, '')
    .replace(/href="javascript:[^"]*"/gi, 'href="#"')
    .replace(/href="https?:\/\/alhodoor\.blogspot\.com\/p\/contact-us\.html"/gi, 'href="/pages/contact-us"')
    .replace(/href="\/pages\/contact-us(?:\.html)?"/gi, 'href="/pages/contact-us"')
    .replace(/href="https?:\/\/alhodoor\.blogspot\.com\/p\/([^".]+)\.html"/gi, 'href="/pages/$1"')
    .replace(/href="https?:\/\/alhodoor\.blogspot\.com\/\d{4}\/\d{2}\/([^".]+)\.html"/gi, 'href="/blog/$1"')
    .replace(/href="https?:\/\/alhodoor\.blogspot\.com[^"]*"/gi, 'href="/blog"')
    // شيل تنسيقات بلوجر الداخلية اللي بتلخبط اتجاه وأسطر النص العربي
    .replace(/\sstyle="[^"]*"/gi, '')
    .replace(/\sstyle='[^']*'/gi, '')
    .replace(/\s(dir|align|width|height|border|face|size|color)="[^"]*"/gi, '')
    .replace(/<\/?font[^>]*>/gi, '')
    .replace(/<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, '')
    .replace(/[\u200b\u200c\u200d\ufeff]/g, '');
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseFeed(data: any): BlogEntry[] {
  const entries = data?.feed?.entry || [];
  return entries.map((entry: any) => {
    const alternate = (entry.link || []).find((l: any) => l.rel === 'alternate')?.href || '';
    const contentHtml = entry.content?.$t || entry.summary?.$t || '';
    const thumb =
      entry['media$thumbnail']?.url ||
      contentHtml.match(/<img[^>]+src="([^"]+)"/i)?.[1] ||
      null;
    return {
      id: slugFromUrl(alternate),
      title: entry.title?.$t || '',
      slug: slugFromUrl(alternate),
      url: `/blog/${slugFromUrl(alternate)}`,
      published: entry.published?.$t || '',
      updated: entry.updated?.$t || '',
      contentHtml: sanitizeBlogHtml(contentHtml),
      summary: stripTags(contentHtml).slice(0, 220),
      thumbnail: thumb,
      labels: (entry.category || []).map((c: any) => c.term).filter(Boolean),
    };
  });
}

async function fetchFeed(path: string): Promise<BlogEntry[]> {
  const res = await fetch(`/api/blog?path=${encodeURIComponent(path)}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('blog feed failed');
  return parseFeed(await res.json());
}

export function fetchBlogPosts(maxResults = 20): Promise<BlogEntry[]> {
  return fetchFeed(`/feeds/posts/default?alt=json&max-results=${maxResults}`);
}

export function fetchBlogPages(): Promise<BlogEntry[]> {
  return fetchFeed('/feeds/pages/default?alt=json&max-results=50');
}

export async function fetchBlogPostBySlug(slug: string): Promise<BlogEntry | null> {
  const posts = await fetchBlogPosts(50);
  return posts.find((p) => p.slug === slug) || null;
}

export async function fetchBlogPageBySlug(slug: string): Promise<BlogEntry | null> {
  const pages = await fetchBlogPages();
  return pages.find((p) => p.slug === slug) || null;
}

/** خريطة الصفحات الثابتة في المنصة لصفحات المدونة. */
export const STATIC_PAGE_SLUGS: Record<string, string> = {
  privacy: 'privacy-policy',
  terms: 'terms-conditions',
  about: 'about-us',
  contact: 'contact-us',
};
