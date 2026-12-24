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

export type PendingSignupProfile = {
  displayName: string;
  email: string;
  photoURL: string;
  phone: string;
  paymentTiming: "start" | "mid" | "end";
};

function actionCodeSettings() {
  return {
    url: `${window.location.origin}/login`,
    handleCodeInApp: true,
  };
}

/** إرسال رابط دخول للبريد فقط، من غير كلمة مرور. */
export async function sendEmailSignInLink(
  auth: Auth,
  email: string,
  pendingSignup?: PendingSignupProfile,
) {
  const cleanEmail = email.trim().toLowerCase();
  await sendSignInLinkToEmail(auth, cleanEmail, actionCodeSettings());
  window.localStorage.setItem(EMAIL_LINK_EMAIL_KEY, cleanEmail);
  if (pendingSignup) {
    window.localStorage.setItem(
      EMAIL_LINK_PENDING_SIGNUP_KEY,
      JSON.stringify({ ...pendingSignup, email: cleanEmail }),
    );
  }
}

/** إرسال رابط لربط البريد بحساب جوجل الحالي. */
export async function sendEmailLinkForAccountLinking(auth: Auth, email: string) {
  const cleanEmail = email.trim().toLowerCase();
  await sendSignInLinkToEmail(auth, cleanEmail, actionCodeSettings());
  window.localStorage.setItem(EMAIL_LINK_EMAIL_KEY, cleanEmail);
  window.localStorage.setItem(EMAIL_LINK_LINK_ACCOUNT_KEY, "1");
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
  let pending: PendingSignupProfile;
  try {
    pending = JSON.parse(raw) as PendingSignupProfile;
  } catch {
    window.localStorage.removeItem(EMAIL_LINK_PENDING_SIGNUP_KEY);
    return false;
  }
  if (!pending.email || pending.email.toLowerCase() !== (user.email || "").toLowerCase()) {
    return false;
  }
  await updateProfile(user, {
    displayName: pending.displayName,
    photoURL: pending.photoURL || null,
  });
  const userRef = doc(firestore, "users", user.uid);
  const existing = await getDoc(userRef);
  if (!existing.exists()) {
    await setDoc(userRef, {
      uid: user.uid,
      email: pending.email,
      displayName: pending.displayName,
      photoURL: pending.photoURL || "",
      phone: pending.phone,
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

/**
 * إكمال الدخول من رابط البريد.
 * لو المستخدم مسجل أصلاً بجوجل وطلب ربط البريد، الرابط بيربط البريد بنفس الحساب
 * بدل ما يعمل حساب منفصل.
 */
export async function completeEmailSignInLink(
  auth: Auth,
  firestore: Firestore,
  email: string,
  href: string,
) {
  const cleanEmail = email.trim().toLowerCase();
  const wantsLink = window.localStorage.getItem(EMAIL_LINK_LINK_ACCOUNT_KEY) === "1";
  let user: User;
  let linkedEmail = false;
  if (wantsLink && auth.currentUser) {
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
