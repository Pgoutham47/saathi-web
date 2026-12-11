import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { ActingBanner } from "@/components/acting-banner";
import { LanguageProvider } from "@/i18n/language";
import "./globals.css";

export const metadata: Metadata = {
  title: "Saathi",
  description: "Help to get a loan or a government scheme for your business.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b5f4b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <LanguageProvider>
          <Suspense fallback={null}>
            <ActingBanner />
          </Suspense>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
