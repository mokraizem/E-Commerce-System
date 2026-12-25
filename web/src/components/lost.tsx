"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { type Stocked, whyNot } from "@/lib/market";
import { paintOf, SIGN_LENGTH } from "@/lib/stalls";
import { Button } from "./button";
import { Shutter } from "./shutter";

/** The last part of the address someone tried, short enough for a sign. */
function signOf(path: string) {
  const last = path.split("/").filter(Boolean).at(-1) ?? "";
  let name = last;
  try {
    name = decodeURIComponent(last);
  } catch {
    // An address with a stray % stays as it is.
  }
  return name.length > SIGN_LENGTH
    ? `${name.slice(0, SIGN_LENGTH - 1)}…`
    : name || "Nobody";
}

const HINTS = {
  up: "Push up to see who is next door",
  down: "Pull down for another stall",
};

/** An address without a page is a stall that nobody rents. Behind its shutter is one of the shops that do exist. */
export function Lost({ neighbours }: { neighbours: Stocked[] }) {
  const asked = signOf(usePathname());
  const [at, setAt] = useState(0);
  const [down, setDown] = useState(true);
  const change = useRef<ReturnType<typeof setTimeout>>(undefined);
  const next = neighbours[at % neighbours.length];
  const found = down ? undefined : next;

  function pull(down: boolean) {
    setDown(down);
    clearTimeout(change.current);
    // Whoever is behind it changes once the shutter is all the way down.
    if (down) change.current = setTimeout(() => setAt(at + 1), 600);
  }

  return (
    <main
      style={next && paintOf(next.shop)}
      className={`flex min-h-svh overflow-hidden transition-colors duration-500 ${found ? "bg-(--tint)" : "bg-fill"}`}
    >
      <div className="page-width flex w-full flex-wrap items-end gap-x-18 gap-y-8 pt-28">
        <div className="max-w-140 flex-[1_1_440px] self-center pb-16 max-sm:basis-full max-sm:pb-0">
          <h1 className="text-display text-balance">
            {found
              ? `${found.shop.name} is open, though`
              : "Nobody has a stall here"}
          </h1>
          <p role="status" className="mt-4 mb-7 text-[19px]">
            {found
              ? `This is not what you were looking for, but it is for sale: ${list.format(found.products.slice(0, 3).map((p) => p.name))}.`
              : "The address may have a typo, or what was here is gone."}
            {down && next && " Push up the shutter to see who is next door."}
          </p>
          <div className="flex flex-wrap gap-2">
            {found && (
              <Link
                href={`/shops/${found.shop.handle}`}
                className="inline-flex min-h-14 items-center rounded-full bg-(--shop) px-6 font-semibold text-(--on-shop) transition hover:opacity-88 active:scale-97"
              >
                Visit {found.shop.name}
              </Link>
            )}
            {next && (
              <Button
                look={found ? "quiet" : "solid"}
                onClick={() => pull(!down)}
                className="min-h-14!"
              >
                {found ? "Pull the shutter down" : "Push up the shutter"}
              </Button>
            )}
            <Link
              href="/"
              className="inline-flex min-h-14 items-center rounded-full bg-ink/8 px-6 font-semibold transition hover:bg-ink/14 active:scale-97"
            >
              Market street
            </Link>
            <Link
              href="/browse"
              className="inline-flex min-h-14 items-center rounded-full bg-ink/8 px-6 font-semibold transition hover:bg-ink/14 active:scale-97"
            >
              All products
            </Link>
          </div>
        </div>
        <div className="mx-auto w-full max-w-95 flex-[0_1_380px]">
          <Shutter
            shop={{
              name: found?.shop.name ?? asked,
              awning: next?.shop.awning ?? "paper",
            }}
            goods={next?.products.filter((p) => !whyNot(p))}
            down={down}
            onPull={pull}
            hints={HINTS}
          />
        </div>
      </div>
    </main>
  );
}

const list = new Intl.ListFormat("en", { type: "conjunction" });
