'use client';

import ProfileMessages from '@/components/features/profile/ProfileMessages';
import {
  PageHeader,
  PageHeaderTitle,
  PageHeaderDescription,
} from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function MessagesPage() {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-start justify-between">
        <PageHeader>
          <PageHeaderTitle>الرسائل والتعليقات</PageHeaderTitle>
          <PageHeaderDescription>
            كل الرسائل والتعليقات اللي وصلتك على صفحتك العامة في جدول واحد:
            شوفها، دوّر فيها، ورد عليها من هنا، وردك بيظهر تحت الرسالة في
            صفحتك.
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
      <ProfileMessages />
    </div>
  );
}
