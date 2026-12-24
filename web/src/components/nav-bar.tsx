"use client";

import * as m from "motion/react-m";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { countItems, useBag } from "@/lib/bag";
import type { Role } from "@/lib/session";
import { useSignInWindow } from "@/lib/sign-in-window";
import { PRODUCT_DRAG_TYPE } from "./product-card";
import { ThemeSwitch } from "./theme-switch";

const SignInWindow = dynamic(() => import("./sign-in-window"), { ssr: false });

const link =
  "inline-flex min-h-11 items-center rounded-full px-4 whitespace-nowrap hover:bg-ink/9 max-sm:px-3";

/** Where "Account" leads for each role. */
const homes = { customer: "/account", vendor: "/vendor", admin: "/office" };

export function NavBar({ role }: { role?: Role }) {
  const [over, setOver] = useState(false);
  const { items, add } = useBag();
  const openSignIn = useSignInWindow((w) => w.open);
  const count = countItems(items);

  useEffect(() => {
    useBag.persist.rehydrate();
  }, []);

  return (
    <header className="sticky top-3 z-20 h-0 px-3">
      <nav
        aria-label="Main"
        className="glass mx-auto flex max-w-230 items-center gap-1 rounded-full p-1.5 font-medium"
      >
        <Link href="/" className={`${link} font-extrabold tracking-tight`}>
          Market
        </Link>
        <Link href="/vendor" className={`${link} max-sm:hidden`}>
          {role === "vendor" ? "My shop" : "Open a shop"}
        </Link>
        <Link
          href={role ? homes[role] : "/sign-in"}
          className={`${link} ml-auto`}
          onClick={(event) => {
            // Signing in never leaves the page. The link still works without scripts or in a new tab.
            if (role || event.metaKey || event.ctrlKey || event.shiftKey)
              return;
            event.preventDefault();
            openSignIn("account");
          }}
        >
          Account
        </Link>
        <ThemeSwitch />
        <output
          aria-label="Bag"
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes(PRODUCT_DRAG_TYPE)) return;
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            add(event.dataTransfer.getData(PRODUCT_DRAG_TYPE));
          }}
          className={`inline-flex min-h-11 items-center rounded-full bg-ink px-4 text-paper transition-transform duration-300 ease-settle ${over ? "scale-125" : ""}`}
        >
          {over ? (
            "Drop to add"
          ) : (
            <>
              Bag,&nbsp;
              {/* A new key makes React replace the number, so it drops in on every change. */}
              <m.span
                key={count}
                initial={count ? { y: -14, opacity: 0 } : false}
                animate={{ y: 0, opacity: 1 }}
              >
                {count}
              </m.span>
            </>
          )}
        </output>
      </nav>
      <SignInWindow />
    </header>
  );
}
