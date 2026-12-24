import { createVerify } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { sendTelegramNotification, telegramConfigured } from '@/lib/server/telegram';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * أحداث المنصة → إشعار تيليجرام (بوت الأدمن + القناة) من سيرفر Vercel.
 * قيم تيليجرام من متغيرات بيئة Vercel فقط (انظر lib/server/telegram).
 * لازم Firebase ID token صالح، والحدث من قائمة معروفة، والتفاصيل قصيرة
 * ومن غير أي أسرار — عشان محدش يقدر يزحم القناة من بره المنصة.
 */

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'studio-6098024039-4334b';

const TELEGRAM_EVENTS: Record<string, string> = {
  signup: '👤 حساب معلم جديد على الحضور',
  login: '🔐 تسجيل دخول على الحضور',
  google_login: '🔐 تسجيل دخول بجوجل على الحضور',
  student_added: '🎓 إضافة طالب جديد',
  student_updated: '✏️ تعديل بيانات طالب',
  student_deleted: '🗑️ حذف طالب',
  attendance_recorded: '✅ تسجيل حضور/غياب',
  absentees_marked: '📌 رصد غياب مجموعة',
  payment_recorded: '💵 تسجيل تحصيل مصاريف يدوياً',
  exam_added: '📝 إضافة نتيجة امتحان',
  exam_deleted: '🗑️ حذف نتيجة امتحان',
  schedule_updated: '🗓️ تحديث مواعيد/جدول',
  grade_settings_updated: '⚙️ تحديث إعدادات رسوم صف',
  withdrawal_requested: '🏦 طلب سحب جديد',
  withdrawal_reviewed: '🏦 مراجعة طلب سحب',
  review_submitted: '⭐ تقييم جديد للمنصة',
  account_updated: '👤 تحديث بيانات حساب',
  account_deletion_requested: '⚠️ طلب حذف حساب',
  promo_created: '🎟️ إنشاء برومو كود',
  promo_updated: '🎟️ تعديل برومو كود',
  promo_deleted: '🎟️ حذف برومو كود',
  broadcast_sent: '📣 إرسال إشعار عام من الأدمن',
  admin_action: '🛠️ عملية إدارة على المنصة',
  contact_message: '✉️ رسالة تواصل جديدة',
  group_updated: '👥 تحديث مجموعة/مواعيدها',
  settings_updated: '⚙️ تحديث إعدادات',
};

const hits = new Map<string, number[]>();

function b64urlJson(part: string): any {
  return JSON.parse(Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
}

let certCache: { at: number; certs: Record<string, string> } | null = null;

async function googleCerts(): Promise<Record<string, string>> {
  if (certCache && Date.now() - certCache.at < 60 * 60 * 1000) return certCache.certs;
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    { cache: 'no-store', signal: AbortSignal.timeout(10000) },
  );
  if (!res.ok) throw new Error('certs ' + res.status);
  const certs = (await res.json()) as Record<string, string>;
  certCache = { at: Date.now(), certs };
  return certs;
}

/** التحقق من Firebase ID token (RS256) بشهادات جوجل العامة. */
async function verifyFirebaseIdToken(idToken: unknown): Promise<any | null> {
  if (typeof idToken !== 'string' || idToken.length > 4096) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = b64urlJson(parts[0]);
    const claims = b64urlJson(parts[1]);
    if (header.alg !== 'RS256' || !header.kid) return null;
    const now = Math.floor(Date.now() / 1000);
    if (
      claims.aud !== PROJECT_ID ||
      claims.iss !== `https://securetoken.google.com/${PROJECT_ID}` ||
      !claims.sub ||
      typeof claims.exp !== 'number' || claims.exp <= now ||
      typeof claims.iat !== 'number' || claims.iat > now + 300
    ) return null;
    const cert = (await googleCerts())[header.kid];
    if (!cert) return null;
    const verifier = createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signature = Buffer.from(parts[2].replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    return verifier.verify(cert, signature) ? claims : null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  let body: any;
  try { body = await req.json(); } catch {
    return NextResponse.json({ ok: false, error: 'بيانات غير صالحة.' }, { status: 400 });
  }
  const claims = await verifyFirebaseIdToken(body?.idToken);
  if (!claims) {
    return NextResponse.json({ ok: false, error: 'لازم تسجّل دخولك الأول.' }, { status: 401 });
  }
  const label = TELEGRAM_EVENTS[String(body?.event || '')];
  if (!label) {
    return NextResponse.json({ ok: false, error: 'حدث غير معروف.' }, { status: 400 });
  }
  const now = Date.now();
  const recent = (hits.get(claims.sub) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 180) {
    return NextResponse.json({ ok: false, error: 'أحداث كتير في وقت قصير.' }, { status: 429 });
  }
  hits.set(claims.sub, [...recent, now]);

  const details = String(body?.details || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500);
  const actor = [claims.name, claims.email].filter(Boolean).join(' — ').slice(0, 160);
  const when = new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date());

  const { sent } = await sendTelegramNotification(
    label + '\n' +
    (actor ? 'المستخدم: ' + actor + '\n' : '') +
    (details ? 'التفاصيل: ' + details + '\n' : '') +
    'الوقت: ' + when + ' (القاهرة)',
  );
  return NextResponse.json({ ok: true, configured: telegramConfigured(), sent });
}
