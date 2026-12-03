import type { Metadata } from "next";
import { Inter, Noto_Sans_Bengali } from "next/font/google";
import { SessionProvider } from "next-auth/react";
import { Toaster } from "sonner";

import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  variable: "--font-bengali",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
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
    <html lang="en" className={`${inter.variable} ${notoSansBengali.variable}`} suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-primary focus:px-4 focus:py-2 focus:text-small focus:font-medium focus:text-primary-foreground"
        >
          Skip to main content
        </a>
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
