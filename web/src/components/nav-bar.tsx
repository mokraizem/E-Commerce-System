"use client";

import { useState } from "react";
import { PRODUCT_DRAG_TYPE } from "./product-card";

type Props = { bagCount: number; onDropProduct: (id: string) => void };

export function NavBar({ bagCount, onDropProduct }: Props) {
  const [over, setOver] = useState(false);
  return (
    <header className="sticky top-3 z-20 h-0 px-3">
      <nav
        aria-label="Main"
        className="glass mx-auto flex max-w-230 items-center justify-between rounded-full p-1.5"
      >
        <a
          href="#top"
          className="inline-flex min-h-11 items-center rounded-full px-4 font-extrabold tracking-tight hover:bg-ink/9"
        >
          Market
        </a>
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
          {over ? "Drop to add" : `Bag, ${bagCount}`}
        </output>
      </nav>
    </header>
  );
}
