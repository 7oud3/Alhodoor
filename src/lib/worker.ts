/**
 * عميل موحّد لخدمات Alhodoor Worker (الدفع بالمحافظ، المساعد الذكي، رفع الصور).
 *
 * عنوان الخدمة يأتي من متغير البيئة NEXT_PUBLIC_ALHODOOR_WORKER_URL إن وُجد،
 * وإلا يُستخدم الرابط المنشور الافتراضي. لا توجد أي مفاتيح سرية هنا —
 * الـ Worker هو المسؤول عن التحقق من المستخدم وصلاحياته من جهة الخادم.
 *
 * نقاط الاتصال:
 *  - POST /create   { uid, plan, number, method } -> { ok, reference, message, amount }
 *  - POST /status   { reference }                 -> { ok, status, message }
 *  - POST /ai/chat  { uid, prompt, feature }      -> { ok, reply }
 *  - POST /upload   multipart { file, uid }       -> { ok, url }
 */

const DEFAULT_WORKER_URL = 'https://alhodoor.7oud3-me.workers.dev';

export const WORKER_BASE_URL = (
  process.env.NEXT_PUBLIC_ALHODOOR_WORKER_URL || DEFAULT_WORKER_URL
).replace(/\/+$/, '');

/** الباقات المدفوعة المتاحة للدفع عبر المحافظ. */
export type PaymentPlan = 'pro' | 'assistant';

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
  pro: { id: 'pro', name: 'الباقة الاحترافية', price: 99 },
  assistant: { id: 'assistant', name: 'باقة المساعد الشخصي', price: 100 },
};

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

async function postJson<T extends WorkerResponse>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${WORKER_BASE_URL}${path}`, {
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
}

/** إنشاء طلب دفع لباقة عبر محفظة إلكترونية. */
export async function createPayment(params: {
  uid: string;
  plan: PaymentPlan;
  number: string;
  method: WalletMethod;
}): Promise<CreatePaymentResult> {
  const number = normalizeEgyptianMobile(params.number);
  if (!number) {
    throw new WorkerError('رقم المحفظة غير صحيح. أدخل رقم موبايل مصري مكوّناً من 11 رقماً يبدأ بـ 01.');
  }

  const data = await postJson<WorkerResponse & Partial<CreatePaymentResult>>('/create', {
    uid: params.uid,
    plan: params.plan,
    number,
    method: params.method,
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
    response = await fetch(`${WORKER_BASE_URL}/upload`, {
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

/** استخراج رسالة عربية قابلة للعرض من أي خطأ. */
export function workerErrorMessage(error: unknown, fallback = 'حدث خطأ غير متوقع. حاول مرة أخرى.'): string {
  if (error instanceof WorkerError) return error.message;
  if (error instanceof Error && /[\u0600-\u06FF]/.test(error.message)) return error.message;
  return fallback;
}
