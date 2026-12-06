import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DocSet 3-in-1 — Aligned Quotation, Tax Invoice & DC Challan Generator",
  description:
    "Generate aligned Quotations, Tax Invoices, and Delivery Challans (DC) in one go using pre-built commercial templates with synchronized serial numbers.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${outfit.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col font-sans bg-slate-100 text-slate-900 selection:bg-teal-700 selection:text-white"
      >
        {children}
      </body>
    </html>
  );
}
