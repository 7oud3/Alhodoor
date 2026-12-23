import { NextRequest, NextResponse } from 'next/server';

const BLOG_BASE = 'https://alhodoor.blogspot.com';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/** سحب محتوى المدونة لحظياً من السيرفر من غير أي كاش، ومن غير ما رابطها يظهر للزوار. */
export async function GET(req: NextRequest) {
  const path = req.nextUrl.searchParams.get('path') || '';
  if (!path.startsWith('/feeds/')) {
    return NextResponse.json({ error: 'bad path' }, { status: 400 });
  }
  try {
    const sep = path.includes('?') ? '&' : '?';
    const res = await fetch(`${BLOG_BASE}${path}${sep}_=${Date.now()}`, {
      headers: { 'User-Agent': 'Alhodoor/1.0', 'Cache-Control': 'no-cache' },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`feed ${res.status}`);
    const data = await res.json();
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    });
  } catch {
    return NextResponse.json({ error: 'blog feed failed' }, { status: 502 });
  }
}
