import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("اتفاقية الاستخدام", "اتفاقية استخدام منصة الحضور وشروط الخدمة للمعلمين والمستخدمين.", "/terms");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
