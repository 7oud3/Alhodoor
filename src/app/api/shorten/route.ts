import { NextRequest, NextResponse } from 'next/server';
import { FIREBASE_PROJECT_ID, verifyFirebaseIdToken } from '@/lib/server/firebase-auth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * اختصار رابط ولي الأمر للمشتركين في باقة اختصار الروابط.
 * التحقق من الاشتراك من مستند المستخدم نفسه، والمفتاح من متغير
 * NODELINK_API_KEY على Vercel فقط، والرابط المختصر بيتحفظ لكل طالب
 * في users/{uid}/shortLinks/{studentId} عشان يتعاد استخدامه.
 */

const FS = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

function fieldValue(fields: any, name: string): any {
  const f = fields?.[name];
  if (!f) return undefined;
  return f.stringValue ?? f.timestampValue ?? f.integerValue ?? f.booleanValue;
}

async function fsGet(path: string, idToken: string) {
  const res = await fetch(`${FS}/${path}`, {
    headers: { Authorization: `Bearer ${idToken}` },
    cache: 'no-store', signal: AbortSignal.timeout(10000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('firestore ' + res.status);
  return res.json();
}

export async function POST(req: NextRequest) {
  let body: any;
  try { body = await req.json(); } catch {
    return NextResponse.json({ ok: false, error: 'بيانات غير صالحة.' }, { status: 400 });
  }
  const claims = await verifyFirebaseIdToken(body?.idToken);
  if (!claims) return NextResponse.json({ ok: false, error: 'لازم تسجّل دخولك الأول.' }, { status: 401 });
  const uid = String(claims.sub);
  const studentId = String(body?.studentId || '').slice(0, 128);
  const title = String(body?.title || '').slice(0, 120);
  if (!studentId || /[\/]/.test(studentId)) {
    return NextResponse.json({ ok: false, error: 'طالب غير صالح.' }, { status: 400 });
  }
  const portalUrl = `https://www.alhodoor.site/p/${uid}/${encodeURIComponent(studentId)}`;

  try {
    const userDoc = await fsGet(`users/${uid}`, body.idToken);
    const fields = userDoc?.fields || {};
    const expiresAt = fieldValue(fields, 'shortLinksExpiresAt');
    const status = fieldValue(fields, 'shortLinksStatus');
    const active = expiresAt && new Date(expiresAt).getTime() > Date.now() && status !== 'inactive';
    if (!active) {
      return NextResponse.json(
        { ok: false, code: 'not_subscribed', error: 'باقة اختصار الروابط مش مفعّلة على حسابك.', url: portalUrl },
        { status: 403 },
      );
    }

    const savedPath = `users/${uid}/shortLinks/${encodeURIComponent(studentId)}`;
    const saved = await fsGet(savedPath, body.idToken);
    const savedUrl = fieldValue(saved?.fields, 'shortUrl');
    if (savedUrl && fieldValue(saved?.fields, 'originalUrl') === portalUrl) {
      return NextResponse.json({ ok: true, shortUrl: savedUrl, reused: true });
    }

    const apiKey = process.env.NODELINK_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ ok: false, error: 'خدمة الاختصار لسه مش مفعّلة من إدارة المنصة.', url: portalUrl }, { status: 503 });
    }
    const res = await fetch('https://pag3.pro/api/v1/shorten', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: portalUrl, ...(title ? { title } : {}) }),
      cache: 'no-store', signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => null);
    const shortUrl = data?.data?.shortUrl;
    if (!res.ok || !shortUrl) {
      return NextResponse.json({ ok: false, error: 'تعذّر اختصار الرابط دلوقتي، جرّب تاني.', url: portalUrl }, { status: 502 });
    }

    await fetch(`${FS}/${savedPath}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${body.idToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: {
        shortUrl: { stringValue: shortUrl },
        originalUrl: { stringValue: portalUrl },
        updatedAt: { timestampValue: new Date().toISOString() },
      } }),
      signal: AbortSignal.timeout(10000),
    }).catch(() => null);

    return NextResponse.json({ ok: true, shortUrl, reused: false });
  } catch {
    return NextResponse.json({ ok: false, error: 'تعذّر اختصار الرابط دلوقتي، جرّب تاني.', url: portalUrl }, { status: 502 });
  }
}
