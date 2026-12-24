// صفحة البروفايل العامة لكل مستخدم — البيانات على Firebase Realtime Database
// publicProfiles/{uid} و profileMessages/{uid}/{messageId}

export const RTDB_URL =
  'https://studio-6098024039-4334b-default-rtdb.firebaseio.com';

export type ProfileTemplate =
  | 'navy'
  | 'emerald'
  | 'sunset'
  | 'violet'
  | 'rose'
  | 'minimal'
  | 'dark';

export type PublicProfile = {
  name?: string;
  description?: string;
  photoURL?: string;
  whatsapp?: string;
  facebook?: string;
  instagram?: string;
  youtube?: string;
  tiktok?: string;
  telegram?: string;
  x?: string;
  website?: string;
  template?: ProfileTemplate;
  isVerified?: boolean;
  updatedAt?: number;
};

export type ProfileMessage = {
  id: string;
  name?: string;
  message?: string;
  createdAt?: number;
  reply?: string;
  repliedAt?: number;
};

export const PROFILE_TEMPLATES: {
  id: ProfileTemplate;
  label: string;
  hero: string;
  accent: string;
  soft: string;
  ring: string;
}[] = [
  {
    id: 'navy',
    label: 'كحلي',
    hero: 'bg-gradient-to-br from-[#071B4A] via-[#0B2E6E] to-[#0E7490]',
    accent: 'bg-blue-600 hover:bg-blue-500 text-white',
    soft: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-sky-300',
    ring: 'ring-blue-500/30',
  },
  {
    id: 'emerald',
    label: 'زمردي',
    hero: 'bg-gradient-to-br from-[#022C22] via-[#065F46] to-[#0D9488]',
    accent: 'bg-emerald-600 hover:bg-emerald-500 text-white',
    soft: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
    ring: 'ring-emerald-500/30',
  },
  {
    id: 'sunset',
    label: 'غروب',
    hero: 'bg-gradient-to-br from-[#431407] via-[#9A3412] to-[#DB2777]',
    accent: 'bg-orange-600 hover:bg-orange-500 text-white',
    soft: 'bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300',
    ring: 'ring-orange-500/30',
  },
  {
    id: 'violet',
    label: 'بنفسجي',
    hero: 'bg-gradient-to-br from-[#2E1065] via-[#6D28D9] to-[#2563EB]',
    accent: 'bg-violet-600 hover:bg-violet-500 text-white',
    soft: 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300',
    ring: 'ring-violet-500/30',
  },
  {
    id: 'rose',
    label: 'وردي',
    hero: 'bg-gradient-to-br from-[#4C0519] via-[#9F1239] to-[#E11D48]',
    accent: 'bg-rose-600 hover:bg-rose-500 text-white',
    soft: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
    ring: 'ring-rose-500/30',
  },
  {
    id: 'minimal',
    label: 'بسيط',
    hero: 'bg-gradient-to-br from-slate-100 via-white to-slate-200 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900',
    accent: 'bg-slate-900 hover:bg-slate-700 text-white dark:bg-white dark:text-slate-900',
    soft: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
    ring: 'ring-slate-400/30',
  },
  {
    id: 'dark',
    label: 'داكن',
    hero: 'bg-gradient-to-br from-black via-[#0F172A] to-[#1E3A8A]',
    accent: 'bg-sky-500 hover:bg-sky-400 text-white',
    soft: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',
    ring: 'ring-sky-500/30',
  },
];

export function templateOf(id?: string) {
  return PROFILE_TEMPLATES.find((t) => t.id === id) || PROFILE_TEMPLATES[0];
}

export function whatsappLink(raw?: string) {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  const intl = digits.startsWith('0') ? `2${digits}` : digits;
  return `https://wa.me/${intl}`;
}

export function socialHref(raw?: string) {
  const v = (raw || '').trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  return `https://${v.replace(/^@/, '')}`;
}

/** قراءة البروفايل من RTDB على السيرفر عشان معاينة المشاركة (OG). */
export async function fetchPublicProfile(
  uid: string,
): Promise<PublicProfile | null> {
  try {
    const res = await fetch(
      `${RTDB_URL}/publicProfiles/${encodeURIComponent(uid)}.json`,
      { next: { revalidate: 60 } },
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === 'object' ? (data as PublicProfile) : null;
  } catch {
    return null;
  }
}
