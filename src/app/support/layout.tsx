import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("الدعم والمساعدة", "مركز دعم منصة الحضور: إجابات ومساعدة للمعلمين في استخدام المنصة وإدارة الطلاب والحضور والحساب.", "/support");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
