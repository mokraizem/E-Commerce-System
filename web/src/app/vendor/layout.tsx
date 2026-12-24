import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeSwitch } from "@/components/theme-switch";
import { getOwnShop } from "@/lib/own-shop";
import { lookOf, paintOf } from "@/lib/stalls";
import { Pages } from "./pages";

const link =
  "inline-flex min-h-11 items-center rounded-full px-4 whitespace-nowrap max-sm:px-[1.6vw] hover:bg-ink/9";

export default async function VendorLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { shop } = await getOwnShop();
  return (
    <>
      <header className="sticky top-3 z-20 h-0 px-3">
        <nav
          aria-label="Your shop"
          className="glass mx-auto flex max-w-250 items-center gap-1 rounded-full p-1.5 max-sm:gap-0.5 max-sm:text-small font-medium"
        >
          <Link
            href="/vendor"
            className={`${link} font-extrabold max-sm:flex-none sm:min-w-0 tracking-tight`}
          >
            {/* A phone has no room for a whole name. */}
            <span
              aria-hidden="true"
              style={paintOf(lookOf(shop.awning))}
              className="grid size-8 flex-none place-items-center rounded-full bg-(--shop) text-(--on-shop) sm:hidden"
            >
              {Array.from(shop.name)[0]}
            </span>
            <span className="truncate max-sm:sr-only">{shop.name}</span>
          </Link>
          <Pages className={link} />
          <Link
            href={`/shops/${shop.handle}`}
            className={`${link} ml-auto max-sm:hidden`}
          >
            See my shop
          </Link>
          <span className="max-sm:ml-auto">
            <ThemeSwitch />
          </span>
        </nav>
      </header>
      {children}
    </>
  );
}
