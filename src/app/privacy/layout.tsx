import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("سياسة الخصوصية", "سياسة خصوصية منصة الحضور: كيف نحمي بيانات المعلمين والطلاب وأولياء الأمور ونستخدمها.", "/privacy");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
