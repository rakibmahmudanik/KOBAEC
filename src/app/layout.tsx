import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { SessionProvider } from "next-auth/react";
import { Toaster } from "sonner";

import { SITE } from "@/lib/seo/metadata";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: "KOBAEC — Korea Bangladesh Education Council",
    template: "%s · KOBAEC",
  },
  description:
    "KOBAEC is the association of Bangladeshi education consultancy agencies working on Korean university admission, application processing and visa services. Verified members, published standards, enforced ethics.",
  keywords: [
    "KOBAEC",
    "Bangladesh Korea education",
    "study in Korea",
    "education consultancy association",
    "Korean university admission Bangladesh",
    "D-2 visa",
    "D-4 visa",
  ],
  openGraph: {
    type: "website",
    siteName: "KOBAEC",
    title: "KOBAEC — Korea Bangladesh Education Council",
    description:
      "Verified member agencies, published policies and enforced professional standards for Bangladesh–Korea education consultancy.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <SessionProvider>
          {children}
          <Toaster
            position="top-right"
            richColors
            closeButton
            toastOptions={{ duration: 5000 }}
          />
        </SessionProvider>
      </body>
    </html>
  );
}
