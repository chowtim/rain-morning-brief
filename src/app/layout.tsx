import type { Metadata } from "next";
import { Noto_Sans_HK } from "next/font/google";
import "./globals.css";

const noto = Noto_Sans_HK({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
  variable: "--font-noto",
});

export const metadata: Metadata = {
  title: "Rain-morning inspection brief",
  description:
    "A draft inspect-first list for one site on a rain morning. It does not issue landslip warnings, does not decide whether a slope meets geotechnical standards, and does not say that work may resume or that a slope is safe.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${noto.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
