'use client';

import { useEffect, useState } from 'react';
import { X, ZoomIn, ZoomOut } from 'lucide-react';

/**
 * لايت بوكس أنيق زي NodeLink: أي صورة محتوى (مقالات/صور طلاب وبروفايل)
 * تتفتح مكبّرة عند الضغط، مع إغلاق بـEsc أو الضغط بره وتكبير إضافي.
 */
export function ImageLightbox() {
  const [src, setSrc] = useState<string | null>(null);
  const [alt, setAlt] = useState('');
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const img = (e.target as HTMLElement).closest('img');
      if (!img) return;
      const s = img.currentSrc || img.src;
      if (!s || s.includes('favicon') || s.includes('logo')) return;
      const inContent = img.closest('.blog-content, [data-lightbox]');
      const bigEnough = img.naturalWidth >= 200 || img.clientWidth >= 120;
      if (!inContent && !bigEnough) return;
      e.preventDefault();
      setSrc(s);
      setAlt(img.alt || '');
      setZoomed(false);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSrc(null);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [src]);

  if (!src) return null;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      onClick={() => setSrc(null)}
      role="dialog"
      aria-label={alt || 'صورة مكبرة'}
    >
      <button
        className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
        onClick={() => setSrc(null)}
        aria-label="إغلاق"
      >
        <X className="h-5 w-5" />
      </button>
      <button
        className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
        onClick={(e) => { e.stopPropagation(); setZoomed(!zoomed); }}
        aria-label={zoomed ? 'تصغير' : 'تكبير'}
      >
        {zoomed ? <ZoomOut className="h-5 w-5" /> : <ZoomIn className="h-5 w-5" />}
      </button>
      <figure className="max-h-full max-w-5xl text-center" onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          onClick={() => setZoomed(!zoomed)}
          className={`mx-auto max-h-[85vh] w-auto cursor-zoom-in rounded-3xl object-contain shadow-2xl transition-transform duration-300 ${zoomed ? 'scale-150 cursor-zoom-out' : ''}`}
        />
        {alt && <figcaption className="mt-4 font-bold text-white/90">{alt}</figcaption>}
      </figure>
    </div>
  );
}
