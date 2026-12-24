import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("من نحن", "تعرف على منصة الحضور، تطبيق المعلم المتكامل لإدارة الطلاب والحضور والغياب والمصاريف والامتحانات بسهولة.", "/about");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
