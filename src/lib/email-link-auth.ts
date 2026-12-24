import {
  EmailAuthProvider,
  isSignInWithEmailLink,
  linkWithCredential,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc, type Firestore } from "firebase/firestore";

export const EMAIL_LINK_EMAIL_KEY = "alhodoor:email-link-email";
export const EMAIL_LINK_PENDING_SIGNUP_KEY = "alhodoor:pending-signup";
export const EMAIL_LINK_LINK_ACCOUNT_KEY = "alhodoor:link-email-account";
const EMAIL_LINK_ATTEMPTS_KEY = "alhodoor:email-link-attempts";

/** بيانات التسجيل المؤقتة ونية الربط صالحة ساعة واحدة بس. */
const PENDING_TTL_MS = 60 * 60 * 1000;
/** تهدئة بين كل رابط دخول والتاني لنفس البريد من نفس الجهاز. */
export const EMAIL_LINK_COOLDOWN_SECONDS = 60;
/** حد أقصى لروابط الدخول من نفس الجهاز في الساعة (حماية من الإزعاج واستنزاف الحصة). */
const MAX_LINKS_PER_HOUR = 5;

/** نطاقات بريد مؤقت معروفة: التسجيل بيها ممنوع عشان الحسابات الوهمية. */
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.info",
  "10minutemail.com",
  "10minutemail.net",
  "tempmail.com",
  "temp-mail.org",
  "yopmail.com",
  "throwaway.email",
  "sharklasers.com",
  "getnada.com",
  "nada.email",
  "dispostable.com",
  "fakeinbox.com",
  "maildrop.cc",
  "trashmail.com",
  "mohmal.com",
  "emailondeck.com",
  "tempinbox.com",
  "burnermail.io",
]);

export type PendingSignupProfile = {
  displayName: string;
  email: string;
  photoURL: string;
  phone: string;
  paymentTiming: "start" | "mid" | "end";
};

type StoredPendingSignup = PendingSignupProfile & { savedAt: number };
type StoredLinkIntent = { uid: string; email: string; savedAt: number };

function actionCodeSettings() {
  return {
    url: `${window.location.origin}/login`,
    handleCodeInApp: true,
  };
}

export function isDisposableEmail(email: string) {
  const domain = email.trim().toLowerCase().split("@")[1] || "";
  return DISPOSABLE_EMAIL_DOMAINS.has(domain);
}

function assertEmailAllowed(email: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
    throw { code: "auth/invalid-email" };
  }
  if (isDisposableEmail(email)) {
    throw { code: "alhodoor/disposable-email" };
  }
}

/**
 * تهدئة محلية قبل طلب رابط جديد: نفس البريد يستنى دقيقة،
 * وأي جهاز له 5 روابط في الساعة كحد أقصى. ده بيقلل إزعاج
 * البريد واستنزاف حصة الإرسال من واجهة المنصة نفسها.
 */
function assertLinkRateLimit(email: string) {
  const now = Date.now();
  let attempts: { email: string; at: number }[] = [];
  try {
    attempts = JSON.parse(window.localStorage.getItem(EMAIL_LINK_ATTEMPTS_KEY) || "[]");
    if (!Array.isArray(attempts)) attempts = [];
  } catch {
    attempts = [];
  }
  attempts = attempts.filter((a) => a && typeof a.at === "number" && now - a.at < 60 * 60 * 1000);
  const lastForEmail = attempts.filter((a) => a.email === email).at(-1);
  if (lastForEmail && now - lastForEmail.at < EMAIL_LINK_COOLDOWN_SECONDS * 1000) {
    const retryAfterSeconds = Math.ceil(
      (EMAIL_LINK_COOLDOWN_SECONDS * 1000 - (now - lastForEmail.at)) / 1000,
    );
    throw { code: "alhodoor/cooldown", retryAfterSeconds };
  }
  if (attempts.length >= MAX_LINKS_PER_HOUR) {
    throw { code: "auth/too-many-requests" };
  }
  attempts.push({ email, at: now });
  window.localStorage.setItem(EMAIL_LINK_ATTEMPTS_KEY, JSON.stringify(attempts));
}

/** إرسال رابط دخول للبريد فقط، من غير كلمة مرور. */
export async function sendEmailSignInLink(
  auth: Auth,
  email: string,
  pendingSignup?: PendingSignupProfile,
) {
  const cleanEmail = email.trim().toLowerCase();
  assertEmailAllowed(cleanEmail);
  assertLinkRateLimit(cleanEmail);
  await sendSignInLinkToEmail(auth, cleanEmail, actionCodeSettings());
  window.localStorage.setItem(EMAIL_LINK_EMAIL_KEY, cleanEmail);
  if (pendingSignup) {
    const stored: StoredPendingSignup = {
      displayName: pendingSignup.displayName.trim().slice(0, 80),
      email: cleanEmail,
      photoURL: /^https:\/\//.test(pendingSignup.photoURL) ? pendingSignup.photoURL.slice(0, 1000) : "",
      phone: pendingSignup.phone.replace(/[^\d+]/g, "").slice(0, 20),
      paymentTiming: pendingSignup.paymentTiming,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(EMAIL_LINK_PENDING_SIGNUP_KEY, JSON.stringify(stored));
  }
}

/** إرسال رابط لربط البريد بحساب جوجل الحالي. */
export async function sendEmailLinkForAccountLinking(auth: Auth, email: string) {
  const cleanEmail = email.trim().toLowerCase();
  assertEmailAllowed(cleanEmail);
  if (!auth.currentUser) throw { code: "auth/requires-recent-login" };
  assertLinkRateLimit(cleanEmail);
  await sendSignInLinkToEmail(auth, cleanEmail, actionCodeSettings());
  window.localStorage.setItem(EMAIL_LINK_EMAIL_KEY, cleanEmail);
  // نية الربط مربوطة بصاحب الحساب الحالي وبوقتها، عشان رابط قديم
  // أو جهاز مشترك ما يربطش البريد بحساب تاني بالغلط.
  const intent: StoredLinkIntent = {
    uid: auth.currentUser.uid,
    email: cleanEmail,
    savedAt: Date.now(),
  };
  window.localStorage.setItem(EMAIL_LINK_LINK_ACCOUNT_KEY, JSON.stringify(intent));
}

export function isEmailSignInLink(auth: Auth, href: string) {
  return isSignInWithEmailLink(auth, href);
}

export function storedEmailLinkEmail() {
  return window.localStorage.getItem(EMAIL_LINK_EMAIL_KEY) || "";
}

async function applyPendingSignup(user: User, firestore: Firestore) {
  const raw = window.localStorage.getItem(EMAIL_LINK_PENDING_SIGNUP_KEY);
  if (!raw) return false;
  let pending: StoredPendingSignup;
  try {
    pending = JSON.parse(raw) as StoredPendingSignup;
  } catch {
    window.localStorage.removeItem(EMAIL_LINK_PENDING_SIGNUP_KEY);
    return false;
  }
  // بيانات قديمة أو ناقصة أو لبريد تاني: تتمسح وما تتطبقش.
  if (
    !pending.savedAt ||
    Date.now() - pending.savedAt > PENDING_TTL_MS ||
    !pending.email ||
    pending.email.toLowerCase() !== (user.email || "").toLowerCase() ||
    typeof pending.displayName !== "string" ||
    !["start", "mid", "end"].includes(pending.paymentTiming)
  ) {
    window.localStorage.removeItem(EMAIL_LINK_PENDING_SIGNUP_KEY);
    return false;
  }
  const displayName = pending.displayName.trim().slice(0, 80);
  const photoURL =
    typeof pending.photoURL === "string" && /^https:\/\//.test(pending.photoURL)
      ? pending.photoURL.slice(0, 1000)
      : "";
  await updateProfile(user, {
    displayName,
    photoURL: photoURL || null,
  });
  const userRef = doc(firestore, "users", user.uid);
  const existing = await getDoc(userRef);
  if (!existing.exists()) {
    await setDoc(userRef, {
      uid: user.uid,
      email: pending.email,
      displayName,
      photoURL,
      phone: String(pending.phone || "").replace(/[^\d+]/g, "").slice(0, 20),
      paymentTiming: pending.paymentTiming,
      createdAt: serverTimestamp(),
      lastLogin: serverTimestamp(),
    });
  } else {
    await setDoc(userRef, { lastLogin: serverTimestamp() }, { merge: true });
  }
  window.localStorage.removeItem(EMAIL_LINK_PENDING_SIGNUP_KEY);
  return true;
}

function readLinkIntent(): StoredLinkIntent | null {
  const raw = window.localStorage.getItem(EMAIL_LINK_LINK_ACCOUNT_KEY);
  if (!raw) return null;
  try {
    const intent = JSON.parse(raw) as StoredLinkIntent;
    if (!intent.uid || !intent.savedAt || Date.now() - intent.savedAt > PENDING_TTL_MS) {
      window.localStorage.removeItem(EMAIL_LINK_LINK_ACCOUNT_KEY);
      return null;
    }
    return intent;
  } catch {
    // قيمة قديمة بصيغة "1" من نسخة سابقة: ما نعتمدش عليها أمنياً.
    window.localStorage.removeItem(EMAIL_LINK_LINK_ACCOUNT_KEY);
    return null;
  }
}

/**
 * إكمال الدخول من رابط البريد.
 * لو المستخدم مسجل أصلاً بجوجل وطلب ربط البريد، الرابط بيربط البريد بنفس الحساب
 * بدل ما يعمل حساب منفصل — بشرط إن نية الربط لنفس الحساب المسجل حالياً.
 */
export async function completeEmailSignInLink(
  auth: Auth,
  firestore: Firestore,
  email: string,
  href: string,
) {
  const cleanEmail = email.trim().toLowerCase();
  const intent = readLinkIntent();
  let user: User;
  let linkedEmail = false;
  if (
    intent &&
    auth.currentUser &&
    intent.uid === auth.currentUser.uid &&
    intent.email === cleanEmail
  ) {
    const credential = EmailAuthProvider.credentialWithLink(cleanEmail, href);
    const result = await linkWithCredential(auth.currentUser, credential);
    user = result.user;
    linkedEmail = true;
  } else {
    const result = await signInWithEmailLink(auth, cleanEmail, href);
    user = result.user;
  }
  const createdProfile = await applyPendingSignup(user, firestore);
  window.localStorage.removeItem(EMAIL_LINK_EMAIL_KEY);
  window.localStorage.removeItem(EMAIL_LINK_LINK_ACCOUNT_KEY);
  return { user, createdProfile, linkedEmail };
}

export function emailLinkErrorMessage(error: any, fallback: string) {
  const code = error?.code || "";
  if (code === "alhodoor/cooldown") {
    const seconds = Math.max(1, Number(error?.retryAfterSeconds) || EMAIL_LINK_COOLDOWN_SECONDS);
    return `استنى ${seconds} ثانية قبل ما تطلب رابط جديد لنفس البريد، وبص في بريدك يمكن الرابط وصل.`;
  }
  if (code === "alhodoor/disposable-email") {
    return "البريد المؤقت مش مسموح للتسجيل. استخدم بريدك الحقيقي عشان حسابك يفضل في أمان وتقدر ترجعله.";
  }
  if (code === "auth/operation-not-allowed") {
    return "الدخول برابط البريد لسه مش مفعّل في إعدادات المنصة. فعّل Email link من Firebase Authentication.";
  }
  if (code === "auth/invalid-action-code" || code === "auth/expired-action-code") {
    return "رابط الدخول انتهى أو اتستخدم قبل كده. اطلب رابط جديد.";
  }
  if (code === "auth/invalid-email") return "الرجاء إدخال بريد إلكتروني صالح.";
  if (code === "auth/too-many-requests") return "طلبات كتير في وقت قصير. استنى شوية وحاول تاني.";
  if (code === "auth/credential-already-in-use" || code === "auth/email-already-in-use") {
    return "البريد ده مربوط بحساب تاني بالفعل.";
  }
  return fallback;
}
