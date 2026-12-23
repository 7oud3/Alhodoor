/**
 * عميل موحّد لخدمات Alhodoor Worker (الدفع بالمحافظ، المساعد الذكي، رفع الصور).
 *
 * عنوان الخدمة يأتي من متغير البيئة NEXT_PUBLIC_ALHODOOR_WORKER_URL إن وُجد،
 * وإلا يُستخدم الرابط المنشور الافتراضي. لا توجد أي مفاتيح سرية هنا —
 * الـ Worker هو المسؤول عن التحقق من المستخدم وصلاحياته من جهة الخادم.
 *
 * نقاط الاتصال:
 *  - POST /create       { uid, plan, number, method }        -> { ok, reference, message, amount }
 *  - POST /wallet/pay   { uid, plan, idToken, idempotencyKey } -> خصم من رصيد محفظة المنصة وتفعيل فوري
 *  - POST /fees/create  { teacherId, studentId, amount, … }  -> { ok, reference, message, amount }
 *  - POST /status       { reference }                        -> { ok, status, message }
 *  - POST /ai/chat      { uid, prompt, feature }             -> { ok, reply }
 *  - POST /upload       multipart { file, uid }              -> { ok, url }
 *  - POST /delete-image { url }                              -> { ok }
 *
 * الدفع نفسه يتم عبر بوابة الدفع من جهة الـ Worker؛ الواجهة لا ترى أي مفتاح.
 */

const DEFAULT_WORKER_URL = 'https://alhodoor.7oud3-me.workers.dev';

export const WORKER_BASE_URL = (
  process.env.NEXT_PUBLIC_ALHODOOR_WORKER_URL || DEFAULT_WORKER_URL
).replace(/\/+$/, '');

/** الباقات المدفوعة المتاحة للدفع عبر المحافظ. */
export type PaymentPlan = 'assistant' | 'links_monthly' | 'links_yearly';

/** طرق الدفع بالمحافظ الإلكترونية المصرية. */
export type WalletMethod = 'vf_cash' | 'or_cash' | 'et_cash';

/** حالة عملية الدفع كما يرجعها الـ Worker. */
export type PaymentStatus = 'pending' | 'completed' | 'rejected';

/**
 * ميزات المساعد الذكي.
 * ملحوظة: هذه أسماء وصفية متفق عليها من جهة الواجهة؛ إن كان الـ Worker
 * يتوقع أسماء مختلفة عدّل القيم هنا فقط وستتحدث كل الواجهات تلقائياً.
 */
export type AiFeature =
  | 'student_analysis'
  | 'parent_message'
  | 'monthly_summary'
  | 'exam_questions'
  | 'general';

export interface PlanInfo {
  id: PaymentPlan;
  name: string;
  /** السعر الشهري بالجنيه المصري (للعرض فقط — المبلغ الفعلي يرجع من الـ Worker). */
  price: number;
}

export const PAYMENT_PLANS: Record<PaymentPlan, PlanInfo> = {
  assistant: { id: 'assistant', name: 'باقة المساعد البشري', price: 100 },
  links_monthly: { id: 'links_monthly', name: 'اختصار روابط أولياء الأمور — شهري', price: 25 },
  links_yearly: { id: 'links_yearly', name: 'اختصار روابط أولياء الأمور — سنوي', price: 199 },
};

/** باقتان إضافيتان اختياريتان لاختصار روابط أولياء الأمور تلقائياً. */
export const ADDON_CATALOG = [
  {
    id: 'links_monthly' as PaymentPlan,
    name: 'اختصار الروابط — شهري',
    price: 25,
    days: 30,
    tagline: 'روابط قصيرة تلقائية لكل ولي أمر لمدة 30 يوماً',
    features: ['رابط مختصر تلقائي لكل طالب', 'معاينة باسم الطالب وصورة المعلم', 'مشاركة سريعة على واتساب', 'تفعيل فوري بعد الدفع'],
  },
  {
    id: 'links_yearly' as PaymentPlan,
    name: 'اختصار الروابط — سنوي',
    price: 199,
    days: 365,
    tagline: 'سنة كاملة من الروابط المختصرة — وفّر 101 ج.م',
    features: ['كل مميزات الباقة الشهرية', '365 يوماً بدون تجديد شهري', 'معاينة احترافية باسم الطالب والمعلم', 'أفضل قيمة للمعلمين'],
  },
];

/** كل الباقات المعروضة في صفحة /plans (المجانية للعرض فقط، لا تُدفع). */
export type PlanId = 'free' | PaymentPlan;

export interface PlanCatalogEntry {
  id: PlanId;
  name: string;
  /** السعر الشهري بالجنيه المصري (للعرض فقط — المبلغ الفعلي يرجع من الـ Worker). */
  price: number;
  tagline: string;
  /** مدة الاشتراك بالأيام عند الدفع (0 للمجانية). */
  days: number;
  features: string[];
}

export const PLAN_CATALOG: PlanCatalogEntry[] = [
  {
    id: 'free',
    name: 'الباقة المجانية',
    price: 0,
    tagline: 'تحكم كامل وكل مميزات المنصة من غير أي تكلفة',
    days: 0,
    features: [
      'تحكم كامل في حسابك وكل أدوات المنصة',
      'تسجيل الحضور والغياب وإدارة الطلاب والمجموعات',
      'متابعة مالية كاملة للمصروفات والمتأخرات',
      'تقارير شهرية مفصلة ورسائل أولياء الأمور',
      'مساعد ذكي لتحليل الطلاب وصياغة الرسائل والأسئلة',
      'بوابة ولي الأمر ودفع المصاريف ومحفظة المدرس',
    ],
  },
  {
    id: 'assistant',
    name: PAYMENT_PLANS.assistant.name,
    price: PAYMENT_PLANS.assistant.price,
    tagline: 'كل مميزات المجانية + مساعد بشري يدير معاك لمدة 30 يوماً',
    days: 30,
    features: [
      'كل مميزات الباقة المجانية والتحكم الكامل',
      'مساعد بشري مخصص يدير معاك الحساب',
      'تسجيل بيانات الطلاب الجدد نيابة عنك',
      'متابعة يومية للحضور والغياب بدقة',
      'تنظيم السجلات المالية وتحصيل الرسوم',
      'تواصل مباشر عبر واتساب على مدار الساعة',
      'تقارير أداء شهرية مرسلة لولي الأمر',
    ],
  },
];

/**
 * صفوف جدول مقارنة الباقات في /plans.
 * القيمة: true = متاحة، false = غير متاحة، نص = وصف مختصر.
 */
export interface PlanComparisonRow {
  label: string;
  free: boolean | string;
  assistant: boolean | string;
}

export const PLAN_COMPARISON: PlanComparisonRow[] = [
  { label: 'تسجيل الحضور والغياب', free: true, assistant: 'نيابة عنك' },
  { label: 'إدارة الطلاب والمجموعات', free: true, assistant: 'نيابة عنك' },
  { label: 'متابعة المصروفات والمتأخرات', free: 'كاملة', assistant: 'تنظيم وتحصيل' },
  { label: 'تقارير الحضور', free: 'شهرية مفصلة', assistant: 'تقرير شهري لولي الأمر' },
  { label: 'رسائل وإشعارات أولياء الأمور', free: true, assistant: true },
  { label: 'المساعد الذكي (تحليل ورسائل وأسئلة)', free: true, assistant: true },
  { label: 'مساعد بشري يدير الحساب', free: false, assistant: true },
  { label: 'تواصل واتساب على مدار الساعة', free: false, assistant: true },
  { label: 'أولوية الدعم الفني', free: true, assistant: true },
  { label: 'مدة الاشتراك', free: 'دائماً', assistant: '30 يوماً' },
];

export interface WalletMethodInfo {
  id: WalletMethod;
  name: string;
  /** كود تأكيد عملية الدفع من الهاتف (يُعرض كإرشاد، ورسالة الـ Worker هي المرجع الأول). */
  confirmCode: string;
  confirmHint: string;
}

export const WALLET_METHODS: Record<WalletMethod, WalletMethodInfo> = {
  vf_cash: {
    id: 'vf_cash',
    name: 'فودافون كاش',
    confirmCode: '*9*1#',
    confirmHint: 'اطلب الكود من خط فودافون المسجل عليه المحفظة وأدخل الرقم السري لتأكيد الدفع.',
  },
  or_cash: {
    id: 'or_cash',
    name: 'أورانج كاش',
    confirmCode: '#7115#',
    confirmHint: 'اطلب الكود من خط أورانج المسجل عليه المحفظة وأدخل الرقم السري ثم اختر تأكيد.',
  },
  et_cash: {
    id: 'et_cash',
    name: 'اتصالات كاش',
    confirmCode: '*777#',
    confirmHint: 'اطلب الكود من خط اتصالات المسجل عليه المحفظة وأدخل الرقم السري لتأكيد الدفع.',
  },
};

export const WALLET_METHOD_LIST: WalletMethodInfo[] = Object.values(WALLET_METHODS);

export interface AiFeatureInfo {
  id: AiFeature;
  name: string;
  description: string;
  placeholder: string;
  /** نص يُسبق به طلب المستخدم ليوجّه المساعد لطبيعة الميزة. */
  promptPrefix: string;
}

export const AI_FEATURES: Record<AiFeature, AiFeatureInfo> = {
  student_analysis: {
    id: 'student_analysis',
    name: 'تحليل طالب',
    description: 'حلّل مستوى طالب وحضوره ودرجاته واقترح خطة تحسين.',
    placeholder: 'مثال: طالب في الصف الثاني الثانوي، غاب 6 حصص هذا الشهر ودرجاته نزلت من 85% إلى 62%…',
    promptPrefix:
      'أنت مساعد مدرّس. حلّل حالة الطالب التالية من حيث الحضور والمستوى الدراسي، واذكر نقاط القوة والضعف وخطة تحسين عملية قصيرة:\n',
  },
  parent_message: {
    id: 'parent_message',
    name: 'رسالة ولي أمر',
    description: 'صياغة رسالة مهذبة وواضحة لولي الأمر جاهزة للإرسال.',
    placeholder: 'مثال: أريد إبلاغ ولي أمر أحمد بغيابه المتكرر هذا الأسبوع…',
    promptPrefix:
      'أنت مساعد مدرّس. اكتب رسالة واتساب مهذبة وواضحة لولي أمر بناءً على التفاصيل التالية، بصيغة جاهزة للإرسال مباشرة:\n',
  },
  monthly_summary: {
    id: 'monthly_summary',
    name: 'ملخص شهر',
    description: 'لخّص نشاط الشهر: حضور، غياب، تحصيل، وملاحظات.',
    placeholder: 'مثال: 24 حصة، متوسط الحضور 88%، تم تحصيل 92% من المصروفات، 3 طلاب متأخرون…',
    promptPrefix:
      'أنت مساعد مدرّس. لخّص نشاط الشهر التالي في تقرير منظم قصير يشمل الحضور والتحصيل وأهم الملاحظات والتوصيات:\n',
  },
  exam_questions: {
    id: 'exam_questions',
    name: 'أسئلة امتحان',
    description: 'توليد أسئلة امتحان مع الإجابات حسب المادة والصف.',
    placeholder: 'مثال: 10 أسئلة اختيار من متعدد في فيزياء الصف الثالث الثانوي عن الديناميكا الحرارية…',
    promptPrefix:
      'أنت مساعد مدرّس. أنشئ أسئلة امتحان منظمة ومرقّمة بناءً على الطلب التالي، وضع الإجابات الصحيحة في نهاية كل سؤال بين قوسين:\n',
  },
  general: {
    id: 'general',
    name: 'سؤال عام',
    description: 'أي استفسار عن المنصة أو إدارة فصولك.',
    placeholder: 'اكتب استفسارك هنا…',
    promptPrefix: '',
  },
};

export const AI_FEATURE_LIST: AiFeatureInfo[] = Object.values(AI_FEATURES);

/** خطأ موحّد برسالة عربية جاهزة للعرض على المستخدم. */
export class WorkerError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'WorkerError';
    this.status = status;
  }
}

interface WorkerResponse {
  ok?: boolean;
  message?: string;
  error?: string;
  [key: string]: unknown;
}

const REQUEST_TIMEOUT_MS = 30_000;

async function fetchWithTimeout(input: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function postJson<T extends WorkerResponse>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetchWithTimeout(`${WORKER_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new WorkerError('تعذّر الاتصال بالخادم. تأكد من اتصالك بالإنترنت وحاول مرة أخرى.');
  }
  return parseResponse<T>(response);
}

async function parseResponse<T extends WorkerResponse>(response: Response): Promise<T> {
  let data: T | null = null;
  try {
    data = (await response.json()) as T;
  } catch {
    data = null;
  }

  if (!response.ok || !data || data.ok === false) {
    const serverMessage =
      (typeof data?.message === 'string' && data.message) ||
      (typeof data?.error === 'string' && data.error) ||
      '';
    throw new WorkerError(
      serverMessage || 'حدث خطأ غير متوقع أثناء تنفيذ الطلب. حاول مرة أخرى بعد قليل.',
      response.status,
    );
  }

  return data;
}

/** تطبيع رقم موبايل مصري إلى 11 رقماً يبدأ بـ 01، أو إرجاع null إن كان غير صالح. */
export function normalizeEgyptianMobile(raw: string): string | null {
  let digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('0020')) digits = digits.slice(4);
  else if (digits.startsWith('20') && digits.length === 12) digits = digits.slice(2);
  if (!/^01[0125]\d{8}$/.test(digits)) return null;
  return digits;
}

export interface CreatePaymentResult {
  reference: string;
  message: string;
  amount: number;
  free?: boolean;
}

export interface PromoResult { code: string; percent: number; originalAmount: number; amount: number; }

/** التحقق من برومو كود وحساب السعر بعد الخصم. */
export async function validatePromo(code: string, uid?: string): Promise<PromoResult> {
  const data = await postJson<WorkerResponse & Partial<PromoResult>>('/promo/validate', {
    code: code.trim().toUpperCase(), uid: uid || '',
  });
  return {
    code: String(data.code || code.trim().toUpperCase()),
    percent: Number(data.percent || 0),
    originalAmount: Number(data.originalAmount || 100),
    amount: Number(data.amount ?? 100),
  };
}

/** إنشاء طلب دفع لباقة عبر محفظة إلكترونية. */
export async function createPayment(params: {
  uid: string;
  plan: PaymentPlan;
  number: string;
  method: WalletMethod;
  promoCode?: string;
}): Promise<CreatePaymentResult> {
  const number = params.number ? normalizeEgyptianMobile(params.number) : '';
  if (params.number && !number) {
    throw new WorkerError('رقم المحفظة غير صحيح. أدخل رقم موبايل مصري مكوّناً من 11 رقماً يبدأ بـ 01.');
  }

  const data = await postJson<WorkerResponse & Partial<CreatePaymentResult>>('/create', {
    uid: params.uid,
    plan: params.plan,
    number: number || '',
    method: params.method,
    promoCode: params.promoCode?.trim().toUpperCase() || '',
  });

  if (!data.reference) {
    throw new WorkerError('لم يرجع الخادم رقماً مرجعياً لعملية الدفع. حاول مرة أخرى أو تواصل مع الدعم.');
  }

  return {
    reference: String(data.reference),
    message:
      typeof data.message === 'string' && data.message
        ? data.message
        : 'تم إنشاء طلب الدفع. أكّد العملية من محفظتك لإتمام الاشتراك.',
    amount: typeof data.amount === 'number' ? data.amount : PAYMENT_PLANS[params.plan].price,
    free: data.free === true,
  };
}


export interface PlatformWalletPaymentResult {
  reference: string;
  message: string;
  amount: number;
  balanceAfter: number;
}

/** شراء باقة من رصيد محفظة المعلم على المنصة نفسها — الخصم والتفعيل في السيرفر. */
export async function payWithPlatformWallet(params: {
  uid: string;
  plan: PaymentPlan;
  idToken: string;
  idempotencyKey: string;
  promoCode?: string;
}): Promise<PlatformWalletPaymentResult> {
  const data = await postJson<WorkerResponse & Partial<PlatformWalletPaymentResult>>('/wallet/pay', {
    uid: params.uid,
    plan: params.plan,
    idToken: params.idToken,
    idempotencyKey: params.idempotencyKey,
    promoCode: params.promoCode?.trim().toUpperCase() || '',
  });
  if (!data.reference) {
    throw new WorkerError('لم يرجع الخادم رقماً مرجعياً لعملية الدفع. حاول مرة أخرى أو تواصل مع الدعم.');
  }
  return {
    reference: String(data.reference),
    message: typeof data.message === 'string' && data.message
      ? data.message
      : 'تم خصم المبلغ من رصيد محفظتك وتفعيل الباقة ✅',
    amount: typeof data.amount === 'number' ? data.amount : PAYMENT_PLANS[params.plan].price,
    balanceAfter: typeof data.balanceAfter === 'number' ? data.balanceAfter : 0,
  };
}

export interface PaymentStatusResult {
  status: PaymentStatus;
  message: string;
}

/** الاستعلام عن حالة عملية دفع برقمها المرجعي. */
export async function paymentStatus(reference: string): Promise<PaymentStatusResult> {
  const data = await postJson<WorkerResponse & { status?: string }>('/status', { reference });

  const status: PaymentStatus =
    data.status === 'completed' || data.status === 'rejected' ? data.status : 'pending';

  return {
    status,
    message: typeof data.message === 'string' ? data.message : '',
  };
}

/** إرسال طلب إلى المساعد الذكي وإرجاع الرد النصي. */
export async function aiChat(params: {
  uid: string;
  prompt: string;
  feature: AiFeature;
}): Promise<string> {
  const prompt = params.prompt.trim();
  if (!prompt) {
    throw new WorkerError('اكتب طلبك أولاً قبل الإرسال.');
  }

  const data = await postJson<WorkerResponse & { reply?: string }>('/ai/chat', {
    uid: params.uid,
    prompt: `${AI_FEATURES[params.feature].promptPrefix}${prompt}`,
    feature: params.feature,
  });

  if (typeof data.reply !== 'string' || !data.reply.trim()) {
    throw new WorkerError('لم يصل رد من المساعد الذكي. حاول مرة أخرى.');
  }

  return data.reply;
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** رفع صورة عبر الـ Worker وإرجاع رابطها العام. */
export async function uploadImage(params: { file: File; uid: string }): Promise<string> {
  const { file, uid } = params;

  if (!file.type.startsWith('image/')) {
    throw new WorkerError('الملف المختار ليس صورة. اختر صورة بصيغة JPG أو PNG أو WebP.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new WorkerError('حجم الصورة كبير. الحد الأقصى 5 ميجابايت.');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('uid', uid);

  let response: Response;
  try {
    response = await fetchWithTimeout(`${WORKER_BASE_URL}/upload`, {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new WorkerError('تعذّر الاتصال بالخادم أثناء رفع الصورة. تأكد من اتصالك بالإنترنت وحاول مرة أخرى.');
  }

  const data = await parseResponse<WorkerResponse & { url?: string }>(response);

  if (typeof data.url !== 'string' || !data.url) {
    throw new WorkerError('تم الرفع لكن لم يرجع الخادم رابط الصورة. حاول مرة أخرى.');
  }

  return data.url;
}

/** حذف صورة مرفوعة من السيرفر (صورة تسجيل لم يكتمل أو صورة بروفايل قديمة). */
export function deleteImage(url: string): void {
  if (!url) return;
  try {
    fetch(`${WORKER_BASE_URL}/delete-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

export interface CreateFeesPaymentResult {
  reference: string;
  message: string;
  amount: number;
}

/** إنشاء طلب دفع مصاريف طالب (بوابة الأهل) عبر محفظة إلكترونية. */
export async function createFeesPayment(params: {
  teacherId: string;
  studentId: string;
  studentName?: string;
  amount: number;
  number: string;
  method: WalletMethod;
  month?: string;
}): Promise<CreateFeesPaymentResult> {
  if (!Number.isInteger(params.amount) || params.amount < 5 || params.amount > 10000) {
    throw new WorkerError('مبلغ المصاريف لازم يكون رقماً صحيحاً من 5 إلى 10000 جنيه.');
  }
  const number = normalizeEgyptianMobile(params.number);
  if (!number) {
    throw new WorkerError('رقم المحفظة غير صحيح. أدخل رقم موبايل مصري مكوّناً من 11 رقماً يبدأ بـ 01.');
  }
  const data = await postJson<WorkerResponse & Partial<CreateFeesPaymentResult>>('/fees/create', {
    teacherId: params.teacherId,
    studentId: params.studentId,
    studentName: params.studentName || undefined,
    amount: params.amount,
    number,
    method: params.method,
    month: params.month || undefined,
  });
  if (!data.reference) {
    throw new WorkerError('لم يرجع الخادم رقماً مرجعياً لعملية الدفع. حاول مرة أخرى أو تواصل مع المعلم.');
  }
  return {
    reference: String(data.reference),
    message:
      typeof data.message === 'string' && data.message
        ? data.message
        : 'هيوصلك طلب تأكيد سحب على محفظتك، أكّده لإتمام الدفع.',
    amount: typeof data.amount === 'number' ? data.amount : params.amount,
  };
}

/**
 * تطبيع رقم واتساب لصيغة wa.me (أرقام فقط بكود الدولة، من غير + أو مسافات).
 * يقبل 01xxxxxxxxx أو +20… أو 20… ويرجع null لو الرقم غير صالح.
 */
export function normalizeWhatsAppNumber(raw: string): string | null {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  const mobile = normalizeEgyptianMobile(digits);
  if (mobile) return `20${mobile.slice(1)}`;
  // أرقام دولية غير مصرية: 8–15 رقماً كما هي.
  if (/^\d{8,15}$/.test(digits) && !digits.startsWith('0')) return digits;
  return null;
}

/** رابط واتساب جاهز، أو null لو رقم الدعم غير مضبوط/غير صالح. */
export function whatsAppHref(phone: string, text: string): string | null {
  const normalized = normalizeWhatsAppNumber(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

/** استخراج رسالة عربية قابلة للعرض من أي خطأ. */
export function workerErrorMessage(error: unknown, fallback = 'حدث خطأ غير متوقع. حاول مرة أخرى.'): string {
  if (error instanceof WorkerError) return error.message;
  if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) return error.message;
  return fallback;
}
