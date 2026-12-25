"use client";

import { Stuck } from "@/components/stuck";
import "./globals.css";

/** When even the frame around every page breaks. It stands alone, so it brings its own. */
export default function GlobalError({ error }: { error: unknown }) {
  return (
    <html lang="en">
      <body>
        <title>Market</title>
        <Stuck error={error} />
      </body>
    </html>
  );
}
