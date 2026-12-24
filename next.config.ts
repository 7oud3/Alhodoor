
import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  // هيدرز أمان: حماية صفحات الدخول والحساب من التضمين في مواقع تانية
  // (clickjacking)، وتسريب رابط الدخول في Referer، وتخمين نوع المحتوى.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(), payment=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // صفحة اتصل بنا الجديدة على نفس نمط روابط الصفحات الثابتة
      { source: '/contact', destination: '/pages/contact-us', permanent: true },
      { source: '/pages/contact-us.html', destination: '/pages/contact-us', permanent: true },
      { source: '/p/contact-us.html', destination: '/pages/contact-us', permanent: true },
    ];
  },
  compress: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts', 'date-fns'],
    staleTimes: { dynamic: 30, static: 180 },
  },
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**.googleusercontent.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'www.appcreator24.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**.top4top.io',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'top4top.io',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'i.ibb.co',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
