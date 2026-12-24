
import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { FirebaseClientProvider } from '@/firebase';
import AuthGuard from '@/components/layout/AuthGuard';
import { AppShell } from '@/components/layout/AppShell';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import CookieConsent from '@/components/layout/CookieConsent';
import InstallAppPrompt from '@/components/layout/InstallAppPrompt';
import VisitTracker from '@/components/layout/VisitTracker';
import { ImageLightbox } from '@/components/ui/image-lightbox';
import Script from 'next/script';
import { SITE_URL, SITE_NAME, SITE_TITLE, SITE_DESCRIPTION, SITE_KEYWORDS, OG_IMAGE } from '@/lib/seo';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: '%s' },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: SITE_NAME,
  authors: [{ name: 'CybeNode', url: SITE_URL }],
  creator: 'CybeNode',
  publisher: 'CybeNode',
  category: 'education',
  manifest: '/manifest.json',
  alternates: { canonical: '/', languages: { 'ar-EG': '/' } },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
  },
  icons: {
    icon: [
      { url: '/favicon.svg?v=5', type: 'image/svg+xml', sizes: 'any' },
      { url: '/api/icon/192', type: 'image/png', sizes: '192x192' },
      { url: '/api/icon/512', type: 'image/png', sizes: '512x512' },
    ],
    shortcut: [{ url: '/favicon.svg?v=5', type: 'image/svg+xml' }],
    apple: [{ url: '/api/icon/180', type: 'image/png', sizes: '180x180' }],
  },
  openGraph: {
    type: 'website',
    locale: 'ar_EG',
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: '/',
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE.url],
  },
  other: { 'og:image:alt': 'الحضور' },
};

// بدون maximumScale حتى يقدر المستخدم يكبّر الصفحة (إمكانية وصول).
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#071B4A' },
    { media: '(prefers-color-scheme: dark)', color: '#050D24' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <meta name="google-adsense-account" content="ca-pub-4623312192017580" />
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4623312192017580"
          crossOrigin="anonymous"
        ></script>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="الحضور" />
        <meta name="yandex-verification" content="0faaccb6c44771f0" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'WebSite',
                  '@id': 'https://www.alhodoor.site/#website',
                  url: 'https://www.alhodoor.site/',
                  name: 'الحضور',
                  alternateName: 'منصة الحضور',
                  description: SITE_DESCRIPTION,
                  inLanguage: 'ar-EG',
                },
                {
                  '@type': 'Organization',
                  '@id': 'https://www.alhodoor.site/#organization',
                  name: 'الحضور',
                  url: 'https://www.alhodoor.site/',
                  logo: 'https://www.alhodoor.site/api/icon/512',
                },
                {
                  '@type': 'SoftwareApplication',
                  name: 'الحضور',
                  operatingSystem: 'Web, Android, iOS',
                  applicationCategory: 'EducationalApplication',
                  description: SITE_DESCRIPTION,
                  offers: { '@type': 'Offer', price: '0', priceCurrency: 'EGP' },
                },
              ],
            }),
          }}
        />
        {/* ملحوظة: لا تضع OAuth Client ID في google-site-verification؛
            قيمة التحقق تأتي من Search Console فقط، وبدونها تُحذف العلامة. */}
      </head>
      <body className="font-body antialiased">
        <Script id="register-sw">
          {`
            if ('serviceWorker' in navigator) {
              window.addEventListener('load', function() {
                navigator.serviceWorker.register('/sw.js').then(function(registration) {
                  console.log('ServiceWorker registration successful');
                }, function(err) {
                  console.log('ServiceWorker registration failed: ', err);
                });
              });
            }
          `}
        </Script>
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-9M1S40WVMH"
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-9M1S40WVMH');
          `}
        </Script>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <FirebaseClientProvider>
            <AuthGuard>
              <AppShell>
                {children}
                <CookieConsent />
                <InstallAppPrompt />
                <VisitTracker />
                <ImageLightbox />
              </AppShell>
            </AuthGuard>
          </FirebaseClientProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
