import type { Metadata } from 'next';

export const SITE_URL = 'https://www.alhodoor.site';
export const SITE_NAME = 'الحضور';
export const SITE_TITLE = 'الحضور | منصة المعلم لإدارة الطلاب والحضور والغياب';
export const SITE_DESCRIPTION =
  'منصة الحضور هي تطبيق المعلم المتكامل لإدارة الطلاب والحضور والغياب والمجموعات والامتحانات والمصاريف، مع روابط متابعة لأولياء الأمور وإشعارات فورية، وتعمل أونلاين وأوفلاين.';
export const SITE_KEYWORDS = [
  'الحضور','منصة الحضور','تطبيق الحضور','إدارة الطلاب','تسجيل الحضور والغياب',
  'حضور وغياب الطلاب','برنامج إدارة الدروس','منصة المعلم','إدارة المجموعات الدراسية',
  'متابعة الطلاب','رابط ولي الأمر','تحصيل مصاريف الطلاب','امتحانات الطلاب',
  'تنظيم مواعيد الدروس','تطبيق للمعلمين','إدارة الفصول','كشف الحضور',
];
export const OG_IMAGE = { url: '/api/icon/512', width: 512, height: 512, alt: 'شعار منصة الحضور' };

export function pageMetadata(title: string, description: string, path: string, keywords: string[] = []): Metadata {
  const fullTitle = `${title} | الحضور`;
  return {
    title,
    description,
    keywords: [...keywords, ...SITE_KEYWORDS],
    alternates: { canonical: path },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
    openGraph: { type: 'website', locale: 'ar_EG', siteName: SITE_NAME, title: fullTitle, description, url: path, images: [OG_IMAGE] },
    twitter: { card: 'summary_large_image', title: fullTitle, description, images: [OG_IMAGE.url] },
  };
}

export const NOINDEX: Metadata = {
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};
