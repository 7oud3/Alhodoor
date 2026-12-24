import { BanterLoader } from '@/components/ui/banter-loader';

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center py-16">
      <BanterLoader label="جاري تحميل البروفايل..." />
    </div>
  );
}
