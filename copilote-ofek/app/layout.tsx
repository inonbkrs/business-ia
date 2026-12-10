import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ביטוח אופק · קופיילוט לנציג (דמו)",
  description: "Démo d'un copilote IA pour conseillers de centre d'appels – données fictives",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
