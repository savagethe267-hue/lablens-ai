import type { ReactNode } from "react";
import type { Metadata } from "next";
import {
  Geist,
  Geist_Mono,
  Noto_Nastaliq_Urdu,
  Noto_Sans_Arabic,
} from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const notoNastaliqUrdu = Noto_Nastaliq_Urdu({
  variable: "--font-urdu-nastaliq",
  weight: ["400", "500", "600", "700"],
  subsets: ["arabic"],
});

const notoSansArabic = Noto_Sans_Arabic({
  variable: "--font-urdu-sans",
  weight: ["400", "500", "600", "700"],
  subsets: ["arabic"],
});

export const metadata: Metadata = {
  title: "LabLens AI by Saim Arshad — Smart Lab Report Explainer",
  description:
    "Plain-language English, Roman Urdu, and Urdu lab report explanations, Pakistani Desi Diet Plan, out-of-range biomarker flags, trend tracking, and Doctor-Visit PDF summaries by Saim Arshad.",
  authors: [{ name: "Saim Arshad" }],
  creator: "Saim Arshad",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${notoNastaliqUrdu.variable} ${notoSansArabic.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-50 text-slate-900 font-sans">
        {children}
      </body>
    </html>
  );
}
