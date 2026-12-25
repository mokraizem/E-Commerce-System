import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Fresh } from "@/components/fresh";
import { restoreTheme } from "@/lib/theme";
import { MotionProvider } from "@/motion/motion-provider";
import { SmoothScroll } from "@/motion/smooth-scroll";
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
      <head>
        {/* Runs before the first paint, so a saved theme never flashes the other one. */}
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed string of our own
          dangerouslySetInnerHTML={{ __html: restoreTheme }}
        />
      </head>
      <body>
        <Fresh />
        <SmoothScroll />
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
