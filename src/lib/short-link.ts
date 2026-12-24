import type { User } from 'firebase/auth';

/**
 * نسخ رابط ولي الأمر: لو المعلم مشترك في باقة اختصار الروابط
 * بيتنسخ الرابط المختصر (وبيتحفظ ويتعاد استخدامه)، ولو مش مشترك
 * بيتنسخ الرابط الأصلي. بيرجع نوع الرابط اللي اتنسخ.
 */
export async function copyParentLink(
  user: User,
  studentId: string,
  studentName?: string,
): Promise<'short' | 'original'> {
  const portalUrl = `${window.location.origin}/p/${user.uid}/${studentId}`;
  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/shorten', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idToken,
        studentId,
        title: studentName ? `متابعة الطالب ${studentName}` : undefined,
      }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.shortUrl) {
      await navigator.clipboard.writeText(data.shortUrl);
      return 'short';
    }
  } catch { /* نكمل بالرابط الأصلي */ }
  await navigator.clipboard.writeText(portalUrl);
  return 'original';
}
