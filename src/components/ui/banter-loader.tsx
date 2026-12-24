'use client';

/**
 * لودر المربعات المتحركة (banter-loader) اللي اختاره محمود
 * لتحميل صفحة البروفايل وصفحة متابعة الأهل.
 * الحركة نفسها معرّفة في globals.css تحت .banter-loader.
 */
export function BanterLoader({
  label,
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-7 ${className}`}
      role="status"
      aria-live="polite"
      aria-label={label || 'جاري التحميل'}
    >
      <div className="banter-loader" dir="ltr" aria-hidden="true">
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className="banter-loader__box" />
        ))}
      </div>
      {label ? (
        <p className="animate-pulse text-lg font-black text-muted-foreground">{label}</p>
      ) : null}
    </div>
  );
}

export default BanterLoader;
