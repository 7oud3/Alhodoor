'use client';

import TeacherBadges from '@/components/features/badges/TeacherBadges';
import { PageHeader, PageHeaderDescription, PageHeaderTitle } from '@/components/layout/PageHeader';

export default function BadgesPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader className="mb-6">
        <PageHeaderTitle>شعاراتي وإنجازاتي</PageHeaderTitle>
        <PageHeaderDescription>
          اجمع الشعارات كلما تقدمت في إدارة طلابك وحضورهم ومدفوعاتهم وامتحاناتهم، واضغط أي شعار لعرض تفاصيله وتقدمك فيه.
        </PageHeaderDescription>
      </PageHeader>
      <TeacherBadges />
    </div>
  );
}
