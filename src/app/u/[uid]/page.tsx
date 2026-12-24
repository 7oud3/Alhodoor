import type { Metadata } from 'next';
import PublicProfileView from '@/components/features/profile/PublicProfileView';
import { fetchPublicProfile } from '@/lib/public-profile';

// المعاينة: اسم صاحب الصفحة، وتحت الوصف، وصورة المعاينة اللي رفعها على حسابه.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ uid: string }>;
}): Promise<Metadata> {
  const { uid } = await params;
  const profile = await fetchPublicProfile(uid);
  const name = profile?.name?.trim() || 'الحضور';
  const description =
    profile?.description?.trim() ||
    'صفحة المعلم على منصة الحضور لإدارة الطلاب والحضور والغياب.';
  const image = profile?.photoURL?.trim();
  return {
    title: name,
    description,
    alternates: { canonical: `/u/${uid}` },
    openGraph: {
      type: 'profile',
      locale: 'ar_EG',
      siteName: 'الحضور',
      title: name,
      description,
      url: `/u/${uid}`,
      images: image ? [{ url: image, alt: name }] : undefined,
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title: name,
      description,
      images: image ? [image] : undefined,
    },
  };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ uid: string }>;
}) {
  const { uid } = await params;
  return <PublicProfileView uid={uid} />;
}
