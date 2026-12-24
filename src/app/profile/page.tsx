'use client';

import ProfileEditor from '@/components/features/profile/ProfileEditor';
import {
  PageHeader,
  PageHeaderTitle,
  PageHeaderDescription,
} from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function ProfilePage() {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-start justify-between">
        <PageHeader>
          <PageHeaderTitle>صفحتي العامة</PageHeaderTitle>
          <PageHeaderDescription>
            اعمل صفحة بروفايل خاصة بيك برابط واحد: اسمك ووصفك وصورتك ووسائل
            تواصلك، واختار قالب العرض اللي يعجبك.
          </PageHeaderDescription>
        </PageHeader>
        <Button
          variant="outline"
          onClick={() => router.back()}
          className="rounded-xl border-primary/20 hover:bg-primary/5"
        >
          <ArrowLeft className="ms-2 h-4 w-4" />
          رجوع
        </Button>
      </div>
      <ProfileEditor />
    </div>
  );
}
