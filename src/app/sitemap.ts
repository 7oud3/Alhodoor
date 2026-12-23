import type { MetadataRoute } from 'next';

const BASE_URL = 'https://www.alhodoor.site';

// صفحات المدونة الثابتة التي لها رابط أساسي داخل المنصة (تجنّب التكرار)
const PAGE_SLUG_ALIASES: Record<string, string> = {
  'privacy-policy': '/privacy',
  'terms-conditions': '/terms',
  'about-us': '/about',
  'contact-us': '/pages/contact-us',
};

type FeedEntry = { slug: string; updated?: string };

function slugFromUrl(url: string): string {
  try {
    const path = new URL(url).pathname;
    return decodeURIComponent(path.split('/').filter(Boolean).pop() || '').replace(/\.html$/, '');
  } catch {
    return '';
  }
}

async function fetchFeedEntries(kind: 'posts' | 'pages'): Promise<FeedEntry[]> {
  try {
    const res = await fetch(
      `https://alhodoor.blogspot.com/feeds/${kind}/default?alt=json&max-results=500`,
      { headers: { 'User-Agent': 'Alhodoor/1.0' }, next: { revalidate: 3600 } },
    );
    if (!res.ok) return [];
    const data = await res.json();
    const entries = data?.feed?.entry || [];
    return entries
      .map((entry: any) => {
        const alternate =
          (entry.link || []).find((l: any) => l.rel === 'alternate')?.href || '';
        return { slug: slugFromUrl(alternate), updated: entry.updated?.$t };
      })
      .filter((e: FeedEntry) => e.slug);
  } catch {
    return [];
  }
}

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${BASE_URL}/plans`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE_URL}/blog`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${BASE_URL}/signup`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/buy`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${BASE_URL}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${BASE_URL}/login`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE_URL}/support`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/pages/contact-us`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${BASE_URL}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${BASE_URL}/terms`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
  ];

  const [posts, pages] = await Promise.all([
    fetchFeedEntries('posts'),
    fetchFeedEntries('pages'),
  ]);

  const postPages: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${BASE_URL}/blog/${encodeURIComponent(post.slug)}`,
    lastModified: post.updated ? new Date(post.updated) : now,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const infoPages: MetadataRoute.Sitemap = pages
    .filter((page) => !PAGE_SLUG_ALIASES[page.slug])
    .map((page) => ({
      url: `${BASE_URL}/pages/${encodeURIComponent(page.slug)}`,
      lastModified: page.updated ? new Date(page.updated) : now,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    }));

  return [...staticPages, ...postPages, ...infoPages];
}
