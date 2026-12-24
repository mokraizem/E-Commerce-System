import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

const schibsted = localFont({
  src: "../fonts/schibsted-grotesk.woff2",
  weight: "400 900",
  variable: "--font-schibsted",
});

export const metadata: Metadata = { title: "Market" };

export default function RootLayout({ children }: { children: ReactNode }) {
  // Browser extensions can add attributes to the html tag before React starts. That is harmless.
  return (
    <html lang="en" className={schibsted.variable} suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
