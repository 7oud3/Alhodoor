import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata("اتصل بنا", "تواصل مع فريق منصة الحضور للاستفسار عن المنصة أو الباقات أو الدعم الفني، وسنرد عليك في أقرب وقت.", "/pages/contact-us");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
