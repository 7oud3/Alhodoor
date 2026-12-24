/**
 * Centralize application constants.
 */

// الأدمن الرئيسي المسؤول عن المنصة: محدش يقدر يزيله أو ينزّل صلاحيته.
export const SUPER_ADMIN_EMAIL = 'info@cybenode.site';

// أدمن بالإيميل (حسابات الإدارة الأصلية) بجانب من يرقّيهم الأدمن الرئيسي
// بحقل role: 'admin' في مستند المستخدم.
export const ADMIN_EMAILS = [
  SUPER_ADMIN_EMAIL,
  'cybenode.site@gmail.com',
  'support.cybenode.site@gmail.com'
];

export const ADMIN_EMAIL = SUPER_ADMIN_EMAIL;

// صلاحية الأدمن بالإيميل تشترط بريداً مؤكداً (emailVerified) لما تكون
// حالة التأكيد معروفة: حساب اتعمل بكلمة مرور ببريد إدارة من غير ما
// يثبت ملكيته ما ياخدش صلاحية. الدخول برابط البريد أو جوجل بيأكد البريد.
// من غير تمرير الحالة (عرض/عدّ بس) بيتحقق من الإيميل فقط.
export function isSuperAdminEmail(email?: string | null, emailVerified?: boolean) {
  if (emailVerified === false) return false;
  return !!email && email.toLowerCase() === SUPER_ADMIN_EMAIL;
}
export function isAdminEmail(email?: string | null, emailVerified?: boolean) {
  if (emailVerified === false) return false;
  return !!email && ADMIN_EMAILS.map(e => e.toLowerCase()).includes(email.toLowerCase());
}
