import Link from "next/link";
import type { ReactNode } from "react";
import { ThemeSwitch } from "@/components/theme-switch";
import { getOwnShop } from "@/lib/own-shop";

const link =
  "inline-flex min-h-11 items-center rounded-full px-4 whitespace-nowrap hover:bg-ink/9";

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
          className="glass mx-auto flex max-w-230 items-center gap-1 rounded-full p-1.5 font-medium"
        >
          <Link
            href="/vendor"
            className={`${link} min-w-0 font-extrabold tracking-tight`}
          >
            <span className="truncate">{shop.name}</span>
          </Link>
          <Link href="/vendor/products" className={link}>
            Products
          </Link>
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
