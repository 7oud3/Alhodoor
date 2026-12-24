'use client';

import { useEffect } from 'react';
import { WORKER_BASE_URL } from '@/lib/worker';

/**
 * تسجيل زيارة حقيقية من أي صفحة يدخل منها الزائر (مش الرئيسية بس):
 * زائر فريد كل يوم من نفس الجهاز، وبعد العدّ بنبعت حدث عشان
 * أي إحصائيات معروضة تتحدث فوراً بدل ما تستنى إعادة تحميل.
 */
export default function VisitTracker() {
  useEffect(() => {
    try {
      let vid = localStorage.getItem('alhodoor-visitor-id');
      if (!vid) {
        vid = Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem('alhodoor-visitor-id', vid);
      }
      const today = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem('alhodoor-visit-day') === today) return;
      fetch(`${WORKER_BASE_URL}/visit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId: vid }),
        keepalive: true,
      })
        .then((r) => r.json())
        .then((d) => {
          if (d?.ok) {
            localStorage.setItem('alhodoor-visit-day', today);
            window.dispatchEvent(new CustomEvent('alhodoor:visit-counted'));
          }
        })
        .catch(() => {});
    } catch {}
  }, []);

  return null;
}
