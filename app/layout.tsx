import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "2026년 2학기 개설강좌 조회 | INU final26",
  description:
    "Supabase final26 테이블 기반 인천대학교 대학(원) 및 학과(부)별 개설강좌 조회 및 AI 분석 대시보드",
  icons: {
    icon: "/INU.png",
    shortcut: "/INU.png",
    apple: "/INU.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
