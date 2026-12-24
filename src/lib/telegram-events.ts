import { getAuth } from 'firebase/auth';

/**
 * إشعارات عمليات المنصة على تيليجرام (بوت الأدمن + قناة الإشعارات).
 * الإرسال بيتم من سيرفر Vercel (/api/telegram/event) بعد التحقق من
 * Firebase ID token، وقيم تيليجرام من متغيرات بيئة Vercel فقط،
 * فمفيش أي توكن في الواجهة. الدالة لا ترمي أخطاء أبداً ولا تعطّل العملية.
 */
export type PlatformEvent =
  | 'signup' | 'login' | 'google_login'
  | 'student_added' | 'student_updated' | 'student_deleted'
  | 'attendance_recorded' | 'absentees_marked'
  | 'payment_recorded' | 'exam_added' | 'exam_deleted'
  | 'schedule_updated' | 'grade_settings_updated'
  | 'withdrawal_requested' | 'withdrawal_reviewed'
  | 'review_submitted' | 'account_updated' | 'account_deletion_requested'
  | 'promo_created' | 'promo_updated' | 'promo_deleted'
  | 'broadcast_sent' | 'admin_action' | 'group_updated' | 'settings_updated';

export function notifyPlatformEvent(event: PlatformEvent, details?: string) {
  try {
    const user = getAuth().currentUser;
    if (!user) return;
    void user.getIdToken()
      .then((idToken) => fetch('/api/telegram/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken, event, details: (details || '').slice(0, 500) }),
        keepalive: true,
      }))
      .catch(() => {});
  } catch {
    // الإشعار اختياري — العملية نفسها أهم.
  }
}
