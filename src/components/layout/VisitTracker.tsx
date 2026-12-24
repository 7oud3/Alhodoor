'use client';

import { useEffect } from 'react';
import { WORKER_BASE_URL } from '@/lib/worker';

/**
 * تسجيل زيارة حقيقية من أي صفحة يدخل منها الزائر (مش الرئيسية بس).
 * كل تحميل صفحة كامل (دخول جديد أو ريفريش) بيتحسب زيارة، والوركر
 * بيمنع العدّ المكرر لنفس الزيارة أو الريفريشات المتتالية بسرعة.
 * بعد العدّ بنبعت حدث فيه العدد الجديد عشان الإحصائيات المعروضة
 * تتحدث فوراً قدام العين.
 */
let sentThisLoad = false;

export default function VisitTracker() {
  useEffect(() => {
    if (sentThisLoad) return;
    sentThisLoad = true;
    try {
      let vid = localStorage.getItem('alhodoor-visitor-id');
      if (!vid) {
        vid = Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem('alhodoor-visitor-id', vid);
      }
      const visitId =
        vid + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      fetch(`${WORKER_BASE_URL}/visit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visitorId: vid, visitId }),
        keepalive: true,
        cache: 'no-store',
      })
        .then((r) => r.json())
        .then((d) => {
          if (d?.ok) {
            window.dispatchEvent(
              new CustomEvent('alhodoor:visit-counted', {
                detail: { visitors: d.visitors, counted: d.counted },
              })
            );
          }
        })
        .catch(() => {});
    } catch {}
  }, []);

  return null;
}
