"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import type { VendorShop } from "@/lib/session";

/** Reminds an admin whose shop this is, and leads back. */
export function AdminStrip({
  shop,
  children,
}: {
  shop: VendorShop;
  children: ReactNode;
}) {
  const router = useRouter();
  useEffect(() => {
    // In another tab the admin may have gone into another shop. This page then follows.
    const look = () =>
      document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [router]);

  return (
    // The strip lies on the page, whatever colour that has, and the page starts below it.
    <div className="relative [&>main]:pt-42 max-sm:[&>main]:pt-46">
      <aside
        aria-label="You are an admin here"
        className="page-width absolute inset-x-0 top-22 z-10"
      >
        <div className="scheme-light flex items-center justify-between gap-x-6 rounded-card-inner bg-sun py-1.5 pr-1.5 pl-5 text-ink">
          <p className="py-1.5">
            You are in <strong>{shop.name}</strong> as an admin
            {shop.status === "paused" && ", and it is paused"}.
            <span className="max-sm:hidden">
              {" "}
              What you change here goes into the log.
            </span>
          </p>
          <Link
            href="/office#shops"
            className="inline-flex min-h-11 flex-none whitespace-pre items-center rounded-full bg-ink px-5 font-semibold text-white transition hover:bg-ink/85 active:scale-97"
          >
            Back<span className="max-sm:sr-only"> to the office</span>
          </Link>
        </div>
      </aside>
      {children}
    </div>
  );
}
