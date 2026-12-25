"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { shopPages } from "@/lib/pages";

/** The pages of a shop, with the open one marked. */
export function Pages({ className }: { className: string }) {
  const now = usePathname();
  return shopPages.map(({ path, name }) => (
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

/** The shop's name opens its own page. */
export function MyShop(props: { className: string; children: ReactNode }) {
  const isHere = usePathname() === "/vendor/shop";
  return (
    <Link
      href="/vendor/shop"
      title="My shop"
      aria-current={isHere ? "page" : undefined}
      className={`${props.className} aria-[current=page]:bg-ink/9`}
    >
      {props.children}
    </Link>
  );
}
