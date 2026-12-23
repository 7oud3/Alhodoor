import { NextRequest, NextResponse } from 'next/server';

const BLOG_BASE = 'https://alhodoor.blogspot.com';

export const dynamic = 'force-dynamic';

/** سحب محتوى المدونة من السيرفر (يتفادى CORS) من غير ما رابطها يظهر للزوار. */
export async function GET(req: NextRequest) {
  const path = req.nextUrl.searchParams.get('path') || '';
  if (!path.startsWith('/feeds/')) {
    return NextResponse.json({ error: 'bad path' }, { status: 400 });
  }
  try {
    const res = await fetch(`${BLOG_BASE}${path}`, {
      headers: { 'User-Agent': 'Alhodoor/1.0' },
      next: { revalidate: 300 },
    });
    if (!res.ok) throw new Error(`feed ${res.status}`);
    const data = await res.json();
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
    });
  } catch {
    return NextResponse.json({ error: 'blog feed failed' }, { status: 502 });
  }
}
