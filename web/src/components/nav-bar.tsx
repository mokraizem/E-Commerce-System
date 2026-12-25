"use client";

import * as m from "motion/react-m";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { countItems, openBag, useBag } from "@/lib/bag";
import { useCanShop } from "@/lib/can-shop";
import { mainPagesOf } from "@/lib/pages";
import type { Viewer } from "@/lib/session";
import { AccountMenu } from "./account-menu";
import { PRODUCT_DRAG_TYPE } from "./product-card";
import { ThemeSwitch } from "./theme-switch";

const SignInWindow = dynamic(() => import("./sign-in-window"), { ssr: false });

const link =
  "inline-flex min-h-11 items-center rounded-full px-4 whitespace-nowrap hover:bg-ink/9 max-sm:px-2 max-[430px]:px-1.25 max-[400px]:px-1";

export function NavBar({ viewer }: { viewer: Viewer | null }) {
  const person = viewer?.id;
  const canShop = useCanShop();
  const [over, setOver] = useState(false);
  const { items, dragged, add } = useBag();
  const count = countItems(items);

  useEffect(() => {
    if (canShop) openBag(person);
  }, [person, canShop]);

  return (
    <header className="sticky top-3 z-20 h-0 px-3">
      <nav
        aria-label="Main"
        className="glass mx-auto flex max-w-230 items-center gap-1 rounded-full p-1.5 font-medium max-sm:gap-0.5 max-[420px]:text-[0.9375rem]"
      >
        {viewer && <AccountMenu viewer={viewer} named />}
        <Link href="/" className={`${link} font-extrabold tracking-tight`}>
          Market
        </Link>
        {/* The smallest phones find it in the footer. */}
        <Link
          href="/browse"
          className={`${link} ${viewer ? "" : "max-[380px]:hidden"}`}
        >
          Browse
        </Link>
        {viewer ? (
          // On a phone these are in the menu.
          <span className="ml-auto flex items-center gap-1">
            {mainPagesOf(viewer).map(({ path, name }) => (
              <Link key={path} href={path} className={`${link} max-md:hidden`}>
                {name}
              </Link>
            ))}
          </span>
        ) : (
          <>
            <Link href="/join?as=vendor" className={`${link} max-sm:hidden`}>
              Open a shop
            </Link>
            <Link href="/sign-in" className={`${link} ml-auto`}>
              Sign in
            </Link>
            <Link
              href="/join"
              className={`${link} bg-ink/9 hover:bg-ink/16 max-sm:px-2`}
            >
              Register
            </Link>
          </>
        )}
        {/* On a phone it is in the footer, to leave room for the links. */}
        <span className="max-sm:hidden">
          <ThemeSwitch />
        </span>
        {canShop && (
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
              add(dragged);
            }}
            className={`rounded-full bg-ink whitespace-nowrap text-paper transition-transform duration-300 ease-settle hover:bg-ink/85 ${over ? "scale-125" : ""}`}
          >
            <Link
              href="/bag"
              draggable={false}
              className="inline-flex min-h-11 items-center px-4 max-sm:px-3"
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
            </Link>
          </output>
        )}
      </nav>
      <SignInWindow />
    </header>
  );
}
