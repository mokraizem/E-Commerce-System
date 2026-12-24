"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import Link from "next/link";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { findProducts } from "@/app/actions";
import { dollars, type Product, productPath } from "@/lib/market";

const PAUSE = 250; // ms without typing before the search starts

export function Search() {
  const [words, setWords] = useState("");
  const [found, setFound] = useState<Product[]>();
  const box = useRef<HTMLElement>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (words.trim().length < 2) return setFound(undefined);
    let old = false;
    const timer = setTimeout(async () => {
      const products = await findProducts(words);
      if (!old) setFound(products);
    }, PAUSE);
    return () => {
      old = true;
      clearTimeout(timer);
    };
  }, [words]);

  // The / key jumps to the search from anywhere on the page.
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest?.("input,textarea");
      if (event.key !== "/" || typing) return;
      event.preventDefault();
      field.current?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      setWords("");
      field.current?.focus();
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || !box.current) return;
    event.preventDefault();
    const stops = [...box.current.querySelectorAll<HTMLElement>("input,a")];
    const now = stops.indexOf(document.activeElement as HTMLElement);
    stops[Math.max(0, now + step)]?.focus();
  }

  return (
    <search
      ref={box}
      onKeyDown={onKeyDown}
      className="relative z-5 max-w-110 flex-[1_1_300px]"
    >
      <label className="block">
        <span className="mb-2 block font-semibold">
          What are you looking for?
        </span>
        <input
          ref={field}
          type="search"
          value={words}
          onChange={(event) => setWords(event.target.value)}
          placeholder="Try mug, plant or lamp"
          autoComplete="off"
          className="min-h-15 w-full rounded-full bg-raised px-6 text-[19px] font-semibold outline-none transition-shadow placeholder:font-normal placeholder:text-muted hover:shadow-[inset_0_0_0_2px_var(--color-ink)] focus:shadow-[inset_0_0_0_3px_var(--color-ink)]"
        />
      </label>
      <AnimatePresence>
        {found && (
          <m.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-x-0 top-[calc(100%+8px)] max-h-90 overflow-y-auto rounded-card bg-raised p-2 shadow-[0_18px_50px_rgb(10_50_70/0.28)]"
          >
            <p role="status" className={found.length ? "sr-only" : "p-3.5"}>
              {found.length
                ? `${found.length} found`
                : "No shop sells that yet. Try a shorter word."}
            </p>
            {found.map((product) => {
              const { id, name, price, image, size, shop } = product;
              return (
                <Link
                  key={id}
                  href={productPath(product)}
                  className="group flex min-h-15 items-center gap-3.5 rounded-sheet-inner px-3.5 py-1.5 hover:bg-ink/8"
                >
                  <span className="grid size-12 flex-none place-items-center transition-transform duration-300 ease-settle group-hover:scale-125 group-focus-visible:scale-125">
                    {image && (
                      <Image
                        src={image}
                        alt=""
                        width={96}
                        height={96}
                        className={
                          size
                            ? "size-12 object-contain"
                            : "size-12 rounded-xl object-cover"
                        }
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <strong className="block">{name}</strong>
                    {shop.name}
                  </span>
                  <span>{dollars(price)}</span>
                </Link>
              );
            })}
          </m.div>
        )}
      </AnimatePresence>
    </search>
  );
}
