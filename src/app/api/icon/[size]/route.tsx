import { ImageResponse } from 'next/og';

export const runtime = 'edge';

/** أيقونة التطبيق PNG بأحجام التثبيت (192/512) — حرف A على كحلي الحضور. */
export async function GET(request: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const size = Math.min(1024, Math.max(48, parseInt(raw, 10) || 512));
  const maskable = new URL(request.url).searchParams.get('maskable') === '1';
  const glyph = Math.round(size * (maskable ? 0.52 : 0.68));
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(145deg,#071B4A 0%,#0B3B8F 55%,#0EA5E9 130%)',
          borderRadius: maskable ? 0 : Math.round(size * 0.22),
          color: '#fff',
          fontSize: glyph,
          fontWeight: 800,
          fontFamily: 'sans-serif',
        }}
      >
        A
      </div>
    ),
    {
      width: size,
      height: size,
      headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
    },
  );
}
