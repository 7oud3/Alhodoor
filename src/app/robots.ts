import type { MetadataRoute } from 'next';

const BASE_URL = 'https://www.alhodoor.site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin',
        '/api',
        '/dashboard',
        '/account',
        '/accounting-period',
        '/archive',
        '/attendance',
        '/auth',
        '/badges',
        '/exams',
        '/groups',
        '/offline-sync',
        '/p/',
        '/pay',
        '/payments',
        '/remove-ads',
        '/reports',
        '/schedule',
        '/settings',
        '/stage',
        '/students',
        '/wallet',
        '/art',
        '/forgot-password',
        '/notifications',
        '/login',
        '/signup',
        '/buy',
      ],
    },
    sitemap: `${BASE_URL}/sitemap.xml`,
  };
}
