/**
 * ملف سيرفر فقط — لا يُستورد من أي مكوّن واجهة.
 *
 * إشعارات تيليجرام من سيرفر Vercel نفسه (مش من الوركر).
 *
 * القيم بتتقرأ من متغيرات بيئة Vercel فقط:
 *  - TELEGRAM_BOT_TOKEN
 *  - TELEGRAM_ADMIN_CHAT_ID  (حساب/محادثة الأدمن عبر البوت)
 *  - TELEGRAM_CHANNEL_ID     (قناة إشعارات المنصة)
 *
 * نفس الإشعار بيروح للاتنين. لو القيم مش محطوطة لسه، الدالة بترجع
 * configured:false من غير ما تعطّل أي عملية في المنصة.
 */

function telegramValue(name: string): string {
  const value = (process.env[name] || '').trim();
  // قيم نائبة قديمة لا تُعتبر إعداداً حقيقياً.
  if (!value || /^(placeholder|changeme|xxx+|your[-_])/i.test(value)) return '';
  return value;
}

export function telegramTargets(): string[] {
  return [
    telegramValue('TELEGRAM_ADMIN_CHAT_ID'),
    telegramValue('TELEGRAM_CHANNEL_ID'),
  ].filter((v, i, arr) => v && arr.indexOf(v) === i);
}

export function telegramConfigured(): boolean {
  return Boolean(telegramValue('TELEGRAM_BOT_TOKEN') && telegramTargets().length);
}

export async function sendTelegramNotification(
  text: string,
): Promise<{ configured: boolean; sent: number }> {
  const token = telegramValue('TELEGRAM_BOT_TOKEN');
  const targets = telegramTargets();
  if (!token || !targets.length) return { configured: false, sent: 0 };

  const message = text.slice(0, 3500);
  let sent = 0;
  await Promise.all(
    targets.map(async (chatId) => {
      try {
        const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: message,
            disable_web_page_preview: true,
          }),
          cache: 'no-store',
          signal: AbortSignal.timeout(10000),
        });
        if (res.ok) sent += 1;
        else console.error('telegram send failed', res.status);
      } catch (e) {
        console.error('telegram send error', e);
      }
    }),
  );
  return { configured: true, sent };
}
