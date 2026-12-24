import { NextResponse } from 'next/server';
import { telegramConfigured, telegramTargets } from '@/lib/server/telegram';

export const dynamic = 'force-dynamic';

/** حالة إعداد إشعارات تيليجرام على Vercel — أسماء المتغيرات فقط، من غير أي قيم. */
export async function GET() {
  return NextResponse.json({
    configured: telegramConfigured(),
    destinations: telegramTargets().length,
    variables: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_ADMIN_CHAT_ID', 'TELEGRAM_CHANNEL_ID'],
    source: 'vercel-env',
  });
}
