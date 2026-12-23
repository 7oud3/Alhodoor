import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * نموذج تواصل معنا زي NodeLink:
 * التوكن بيتحط في متغير بيئة على السيرفر CONTACT_TOKEN (مش في الكود ولا الواجهة).
 * من غير المتغير النموذج بيقف برسالة واضحة، وبيه الرسالة بتتبعت لصندوق
 * الرسائل الخارجي (نفس نظام NodeLink) وبتتسجل كمان في contactMessages
 * وبتظهر فوراً في لوحة الأدمن ← رسائل التواصل.
 */
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'studio-6098024039-4334b';
const INBOX_URL = process.env.CONTACT_API_URL || 'https://message.458665853.workers.dev/api/v1/inbox';
const hits = new Map<string, number[]>();

function clean(v: unknown, max: number) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

export async function POST(req: NextRequest) {
  if (!process.env.CONTACT_TOKEN) {
    return NextResponse.json(
      { error: 'نموذج التواصل لسه مش مفعّل. تواصل معنا عبر واتساب الدعم.' },
      { status: 503 },
    );
  }
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 5) {
    return NextResponse.json({ error: 'رسائل كتير في وقت قصير، استنى دقيقة وحاول تاني.' }, { status: 429 });
  }
  hits.set(ip, [...recent, now]);

  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'بيانات غير صالحة.' }, { status: 400 }); }
  if (clean(body?.website, 10)) return NextResponse.json({ ok: true }); // honeypot

  const name = clean(body?.name, 80);
  const email = clean(body?.email, 120);
  const phone = clean(body?.phone, 30);
  const subject = clean(body?.subject, 120) || 'رسالة من صفحة تواصل معنا';
  const message = clean(body?.message, 3000);
  if (name.length < 2 || message.length < 5 || (!email && !phone)) {
    return NextResponse.json({ error: 'اكتب الاسم والرسالة ووسيلة تواصل واحدة على الأقل.' }, { status: 400 });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'البريد الإلكتروني غير صحيح.' }, { status: 400 });
  }

  const fields: Record<string, any> = {
    name: { stringValue: name },
    email: { stringValue: email },
    phone: { stringValue: phone },
    subject: { stringValue: subject },
    message: { stringValue: message },
    status: { stringValue: 'pending' },
    source: { stringValue: 'contact-page' },
    createdAt: { timestampValue: new Date().toISOString() },
  };
  // الإرسال لصندوق الرسائل الخارجي بالتوكن (زي NodeLink)، مع Origin الموقع
  // عشان التوكن المقيّد بالنطاق يشتغل.
  const inboxPayload: Record<string, string> = { name, subject, message };
  if (email) inboxPayload.email = email;
  if (phone) inboxPayload.phone = phone;
  let inboxOk = false;
  try {
    const inboxRes = await fetch(INBOX_URL, {
      method: 'POST',
      headers: {
        'X-API-Key': process.env.CONTACT_TOKEN!.trim(),
        'Content-Type': 'application/json',
        Origin: 'https://www.alhodoor.site',
        Referer: 'https://www.alhodoor.site/pages/contact-us',
      },
      body: JSON.stringify(inboxPayload),
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
    inboxOk = inboxRes.ok;
    if (!inboxOk) console.error('contact inbox failed', inboxRes.status, await inboxRes.text().catch(() => ''));
  } catch (e) {
    console.error('contact inbox error', e);
  }

  // نسخة في Firestore للأدمن (حتى لو الصندوق الخارجي وقع).
  let saved = false;
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/contactMessages`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }), cache: 'no-store' },
    );
    saved = res.ok;
    if (!saved) console.error('contact firestore failed', res.status, await res.text().catch(() => ''));
  } catch (e) {
    console.error('contact firestore error', e);
  }

  // إشعار تيليجرام (بوت الأدمن + القناة) عبر الوركر — اختياري ولا يعطّل الإرسال.
  try {
    await fetch('https://alhodoor.7oud3-me.workers.dev/telegram/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Contact-Token': process.env.CONTACT_TOKEN!.trim() },
      body: JSON.stringify({ name, subject, message }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
  } catch {}

  if (!inboxOk && !saved) {
    return NextResponse.json({ error: 'تعذّر إرسال الرسالة دلوقتي، جرّب تاني أو كلمنا واتساب.' }, { status: 502 });
  }
  return NextResponse.json({ ok: true, inbox: inboxOk });
}
