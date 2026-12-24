"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const pages = [
  { path: "/vendor/orders", name: "Orders" },
  { path: "/vendor/products", name: "Products" },
  { path: "/vendor/payments", name: "Payments" },
];

/** The pages of a shop, with the open one marked. */
export function Pages({ className }: { className: string }) {
  const now = usePathname();
  return pages.map(({ path, name }) => (
    <Link
      key={path}
      href={path}
      aria-current={now.startsWith(path) ? "page" : undefined}
      className={`${className} aria-[current=page]:bg-ink/9`}
    >
      {name}
    </Link>
  ));
}
