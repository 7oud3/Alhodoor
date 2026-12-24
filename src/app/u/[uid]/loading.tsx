import { BanterLoader } from '@/components/ui/banter-loader';

export default function Loading() {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-50 dark:bg-slate-950" dir="rtl">
      <BanterLoader label="جاري تحميل البروفايل..." />
    </div>
  );
}
