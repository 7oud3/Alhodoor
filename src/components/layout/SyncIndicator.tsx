'use client';

import { useState, useEffect } from 'react';
import { WifiOff, RefreshCw, CheckCircle2, UploadCloud } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useLivePortalSync } from '@/hooks/use-app-data';
import { useToast } from '@/hooks/use-toast';

export default function SyncIndicator() {
  const [isOnline, setIsOnline] = useState(true);
  const { syncAll, isSyncing, lastSync } = useLivePortalSync();
  const { toast } = useToast();

  useEffect(() => {
    const update = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const handleManualSync = async () => {
    const { ok, total } = await syncAll();
    toast({
      title: total === 0 ? 'لا يوجد طلاب لرفعهم' : 'تم رفع الكل',
      description: total === 0 ? undefined : `اترفعت بيانات ${ok} من ${total} طالب لبوابة الأهل.`,
    });
  };

  return (
    <div className="flex items-center gap-2">
      {isOnline ? (
        <Badge
          variant="outline"
          className={cn(
            "rounded-full gap-1.5 px-3 py-1 font-bold border-emerald-200 transition-all duration-500",
            isSyncing ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-emerald-50 text-emerald-600"
          )}
          title={lastSync ? `آخر رفع: ${lastSync.toLocaleTimeString('ar-EG')} — التحديث التلقائي كل دقيقة` : 'التحديث التلقائي كل دقيقة'}
        >
          {isSyncing ? (
            <>
              <RefreshCw className="h-3 w-3 animate-spin" />
              <span className="text-[10px]">جاري الرفع...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3 w-3" />
              <span className="text-[10px]">تحديث كل دقيقة</span>
            </>
          )}
        </Badge>
      ) : (
        <Badge
          variant="outline"
          className="rounded-full gap-1.5 px-3 py-1 font-bold bg-amber-50 text-amber-600 border-amber-200 animate-pulse"
        >
          <WifiOff className="h-3 w-3" />
          <span className="text-[10px]">وضع الأوفلاين نشط</span>
        </Badge>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleManualSync}
        disabled={isSyncing || !isOnline}
        className="rounded-full h-7 px-3 gap-1.5 text-[11px] font-bold"
        title="رفع بيانات كل الطلاب لبوابة الأهل دلوقتي"
      >
        {isSyncing ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
        رفع الكل
      </Button>
    </div>
  );
}
