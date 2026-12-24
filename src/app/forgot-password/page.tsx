import { redirect } from "next/navigation";

export default function ForgotPasswordPage() {
  // الدخول بقى برابط البريد من غير كلمة مرور، فمفيش إعادة تعيين.
  redirect("/login");
}
