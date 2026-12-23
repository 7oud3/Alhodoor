import type { Metadata } from 'next';
import type { ReactNode } from 'react';

const RTDB_URL = 'https://studio-6098024039-4334b-default-rtdb.firebaseio.com';
const SITE_URL = 'https://www.alhodoor.site';

interface PortalInfo {
  name?: string;
  teacherName?: string;
  teacherPhoto?: string;
}

async function fetchPortalInfo(teacherId: string, studentId: string): Promise<PortalInfo | null> {
  try {
    const res = await fetch(
      `${RTDB_URL}/portal/${encodeURIComponent(teacherId)}/${encodeURIComponent(studentId)}/info.json`,
      { next: { revalidate: 300 } },
    );
    if (!res.ok) return null;
    return (await res.json()) as PortalInfo | null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ teacherId: string; studentId: string }>;
}): Promise<Metadata> {
  const { teacherId, studentId } = await params;
  const info = await fetchPortalInfo(teacherId, studentId);
  const studentName = info?.name?.trim() || 'الطالب';
  const teacherName = info?.teacherName?.trim() || 'المعلم';
  const title = `${studentName} | منصة الحضور`;
  const description = `رابط المعاينة الخاص بالطالب ${studentName} والمعلم ${teacherName} — تابع الحضور والدرجات والمستحقات على منصة الحضور.`;
  const image = info?.teacherPhoto?.trim() || `${SITE_URL}/icon.svg`;
  const url = `${SITE_URL}/p/${teacherId}/${studentId}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url,
      siteName: 'منصة الحضور',
      locale: 'ar_EG',
      type: 'website',
      images: [{ url: image, alt: `صورة المعلم ${teacherName}` }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

export default function ParentPortalLayout({ children }: { children: ReactNode }) {
  return children;
}
