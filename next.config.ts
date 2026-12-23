
import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // صفحة التواصل القديمة من المدونة اتبدلت بصفحة /contact الجديدة
      { source: '/pages/contact-us', destination: '/contact', permanent: true },
      { source: '/pages/contact-us.html', destination: '/contact', permanent: true },
      { source: '/p/contact-us.html', destination: '/contact', permanent: true },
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
