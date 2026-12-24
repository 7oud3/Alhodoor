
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

export const metadata: Metadata = {
  title: 'الحضور',
  description: 'تطبيق لإدارة الطلاب والمدفوعات بكفاءة تامة أوفلاين وأونلاين - منصة المعلم المتكاملة',
  manifest: '/manifest.json',
  robots: 'index, follow',
  icons: {
    icon: [
      { url: '/favicon.svg?v=4', type: 'image/svg+xml', sizes: 'any' },
      { url: '/favicon.svg?v=4', type: 'image/svg+xml', sizes: '16x16' },
      { url: '/favicon.svg?v=4', type: 'image/svg+xml', sizes: '32x32' },
      { url: '/favicon.svg?v=4', type: 'image/svg+xml', sizes: '192x192' },
      { url: '/favicon.svg?v=4', type: 'image/svg+xml', sizes: '512x512' },
    ],
    shortcut: [{ url: '/favicon.svg?v=4', type: 'image/svg+xml' }],
    apple: [{ url: '/api/icon/180', type: 'image/png', sizes: '180x180' }],
  },
  openGraph: {
    title: 'الحضور',
    description: 'منصة المعلم المتكاملة لإدارة الطلاب والحضور والمدفوعات',
    images: [{ url: '/logo.svg' }],
  },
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
