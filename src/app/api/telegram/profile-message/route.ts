import { NextRequest, NextResponse } from 'next/server';
import { sendTelegramNotification } from '@/lib/server/telegram';
import { RTDB_URL } from '@/lib/public-profile';
import { WORKER_BASE_URL } from '@/lib/worker';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * رسالة جديدة على صفحة بروفايل عامة → إشعار تيليجرام (بوت الأدمن + القناة)
 * + إشعار لصاحب الصفحة في جرس لوحة التحكم وعلى جهازه عبر الـ Worker.
 *
 * الزائر ممكن يكون مش مسجّل دخول، فمفيش ID token. عشان محدش يزحم
 * التيليجرام من بره، السيرفر بيتحقق بنفسه إن الرسالة موجودة فعلاً في
 * RTDB ولسه واصلة من دقايق، وبيبعت مرة واحدة بس لكل رسالة،
 * مع حد لعدد الإشعارات في الدقيقة لكل صفحة.
 */

const notified = new Map<string, number>();
const hits = new Map<string, number[]>();

function clean(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

async function rtdbGet(path: string): Promise<any> {
  const res = await fetch(`${RTDB_URL}/${path}.json`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  return res.json();
}

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'بيانات غير صالحة.' }, { status: 400 });
  }

  const uid = clean(body?.uid, 128);
  const messageId = clean(body?.messageId, 64);
  if (!/^[A-Za-z0-9_-]+$/.test(uid) || !/^[A-Za-z0-9_-]+$/.test(messageId)) {
    return NextResponse.json({ ok: false, error: 'بيانات غير صالحة.' }, { status: 400 });
  }

  const key = `${uid}/${messageId}`;
  const now = Date.now();
  // إشعار واحد بس لكل رسالة (حتى لو الطلب اتكرر).
  if (notified.has(key)) return NextResponse.json({ ok: true, duplicate: true });
  for (const [k, t] of notified) if (now - t > 60 * 60 * 1000) notified.delete(k);

  const recent = (hits.get(uid) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 30) {
    return NextResponse.json({ ok: false, error: 'رسائل كتير في وقت قصير.' }, { status: 429 });
  }
  hits.set(uid, [...recent, now]);

  let message: any = null;
  let profile: any = null;
  try {
    [message, profile] = await Promise.all([
      rtdbGet(`profileMessages/${encodeURIComponent(uid)}/${encodeURIComponent(messageId)}`),
      rtdbGet(`publicProfiles/${encodeURIComponent(uid)}`),
    ]);
  } catch {
    return NextResponse.json({ ok: false, error: 'تعذّر التحقق من الرسالة.' }, { status: 502 });
  }

  const text = clean(message?.message, 500);
  const createdAt = Number(message?.createdAt || 0);
  if (!text || !createdAt) {
    return NextResponse.json({ ok: false, error: 'الرسالة مش موجودة.' }, { status: 404 });
  }
  // بس الرسائل اللي لسه واصلة، عشان محدش يعيد إشعار رسائل قديمة.
  if (Math.abs(now - createdAt) > 15 * 60 * 1000) {
    return NextResponse.json({ ok: true, stale: true });
  }

  notified.set(key, now);
  const owner = clean(profile?.name, 80) || 'مستخدم الحضور';
  const sender = clean(message?.name, 80) || 'زائر';
  // التيليجرام للأدمن، وإشعار صاحب الصفحة (جرس + جهاز) من الـ Worker
  // اللي بيتحقق من الرسالة بنفسه وبيعمل إشعار واحد بس لكل رسالة.
  const [result, ownerNotify] = await Promise.all([
    sendTelegramNotification(
      [
        '💬 رسالة جديدة على صفحة بروفايل في الحضور',
        `الصفحة: ${owner}`,
        `من: ${sender}`,
        `الرسالة: ${text}`,
        `الرابط: https://www.alhodoor.site/u/${uid}`,
      ].join('\n'),
    ),
    fetch(`${WORKER_BASE_URL}/profile-message/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, messageId }),
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    })
      .then(async (res) => (await res.json().catch(() => null)) || { ok: false })
      .catch(() => ({ ok: false })),
  ]);
  return NextResponse.json({ ok: true, ...result, ownerNotify });
}
