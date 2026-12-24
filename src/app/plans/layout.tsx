import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("باقات الحضور", "تعرف على باقات منصة الحضور: كل المميزات مجاناً لإدارة الطلاب والحضور والغياب، وباقات اختيارية للمساعد البشري واختصار روابط أولياء الأمور.", "/plans");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
