"use client";

import * as m from "motion/react-m";
import Link from "next/link";
import { useState } from "react";
import { SignOut } from "@/components/sign-out";
import { ThemeSwitch } from "@/components/theme-switch";

const parts = [
  { id: "applications", name: "Applications" },
  { id: "shops", name: "Shops" },
  { id: "products", name: "Products" },
  { id: "customers", name: "Customers" },
  { id: "commission", name: "Commission" },
  { id: "log", name: "Log" },
];

/** Leads to the parts of the office. On a phone the links scroll sideways. */
export function OfficeBar() {
  const [over, setOver] = useState("");
  return (
    <header className="sticky top-3 z-20 h-0 px-3">
      <nav
        aria-label="Office"
        className="glass mx-auto flex max-w-260 items-center gap-1 rounded-full p-1.5 font-medium"
      >
        <ul
          onMouseLeave={() => setOver("")}
          className="flex min-w-0 grow overflow-x-auto rounded-full [scrollbar-width:none]"
        >
          {parts.map(({ id, name }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                onMouseEnter={() => setOver(id)}
                className="relative inline-flex min-h-11 items-center rounded-full px-4 whitespace-nowrap -outline-offset-3"
              >
                {over === id && (
                  <m.span
                    layoutId="office-bar"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.35 }}
                    className="absolute inset-0 rounded-full bg-ink/9"
                  />
                )}
                <span className="relative">{name}</span>
              </a>
            </li>
          ))}
        </ul>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-full px-4 whitespace-nowrap hover:bg-ink/9 max-md:hidden"
        >
          See the market
        </Link>
        <ThemeSwitch />
        <SignOut className="max-sm:px-3.5" />
      </nav>
    </header>
  );
}
