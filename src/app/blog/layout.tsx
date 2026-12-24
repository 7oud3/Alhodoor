import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("مدونة الحضور", "مقالات ونصائح للمعلمين عن إدارة الطلاب والحضور والغياب وتنظيم الدروس والمجموعات من مدونة منصة الحضور.", "/blog");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
