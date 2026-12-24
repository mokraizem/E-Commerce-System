"use client";

import * as m from "motion/react-m";
import { useState } from "react";
import { PRODUCT_DRAG_TYPE } from "./product-card";
import { ThemeSwitch } from "./theme-switch";

type Props = { bagCount: number; onDropProduct: (id: string) => void };

export function NavBar({ bagCount, onDropProduct }: Props) {
  const [over, setOver] = useState(false);
  return (
    <header className="sticky top-3 z-20 h-0 px-3">
      <nav
        aria-label="Main"
        className="glass mx-auto flex max-w-230 items-center gap-1 rounded-full p-1.5"
      >
        <a
          href="#top"
          className="mr-auto inline-flex min-h-11 items-center rounded-full px-4 font-extrabold tracking-tight hover:bg-ink/9"
        >
          Market
        </a>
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
            onDropProduct(event.dataTransfer.getData(PRODUCT_DRAG_TYPE));
          }}
          className={`inline-flex min-h-11 items-center rounded-full bg-ink px-4 font-medium text-paper transition-transform duration-300 ease-settle ${over ? "scale-125" : ""}`}
        >
          {over ? (
            "Drop to add"
          ) : (
            <>
              Bag,&nbsp;
              {/* A new key makes React replace the number, so it drops in on every change. */}
              <m.span
                key={bagCount}
                initial={bagCount ? { y: -14, opacity: 0 } : false}
                animate={{ y: 0, opacity: 1 }}
              >
                {bagCount}
              </m.span>
            </>
          )}
        </output>
      </nav>
    </header>
  );
}
