import { BanterLoader } from '@/components/ui/banter-loader';

export default function Loading() {
  return (
    <div className="flex h-screen items-center justify-center bg-muted/50" dir="rtl">
      <BanterLoader label="جاري جلب تقرير الطالب..." />
    </div>
  );
}
