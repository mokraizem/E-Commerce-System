"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import { shopPages } from "@/lib/pages";

type PagesProps = {
  className: string;
  /** How many customers wait for an answer. */
  waiting: number;
};

/** The pages of a shop, with the open one marked. On a phone they scroll sideways. */
export function Pages({ className, waiting }: PagesProps) {
  const now = usePathname();
  const row = useRef<HTMLUListElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another page is another link
  useEffect(() => {
    const open = row.current?.querySelector<HTMLElement>("[aria-current]");
    if (!row.current || !open) return;
    const middle = open.offsetLeft + open.offsetWidth / 2;
    row.current.scrollLeft = middle - row.current.clientWidth / 2;
  }, [now]);
  return (
    <ul
      ref={row}
      className="relative flex min-w-0 grow gap-1 overflow-x-auto rounded-full [scrollbar-width:none]"
    >
      {shopPages.map(({ path, name }) => (
        <li key={path}>
          <Link
            href={path}
            aria-current={now.startsWith(path) ? "page" : undefined}
            className={`${className} -outline-offset-3 aria-[current=page]:bg-ink/9`}
          >
            {name}
            {name === "Messages" && waiting > 0 && `, ${waiting}`}
          </Link>
        </li>
      ))}
    </ul>
  );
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
