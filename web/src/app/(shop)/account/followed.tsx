"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { followShop } from "@/app/actions";
import { Stall } from "@/components/stall";
import type { Shop, Stocked } from "@/lib/market";
import { useFlip } from "@/motion/use-flip";

/** Longer than a double click takes. */
const DOUBLE = 260;

/** The stalls someone follows. One press goes in, two take it off the street. */
export function Followed({ stalls }: { stalls: Stocked[] }) {
  const router = useRouter();
  const [gone, setGone] = useState<Shop[]>([]);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const list = useRef<HTMLUListElement>(null);
  const flip = useFlip(list);
  const going = useRef<ReturnType<typeof setTimeout>>(undefined);
  const shown = stalls.filter((s) => !gone.some((g) => g.id === s.shop.id));
  const last = gone.at(-1);

  function follow(shop: Shop, on: boolean) {
    clearTimeout(going.current);
    flip(() =>
      setGone((all) =>
        on ? all.filter((g) => g.id !== shop.id) : [...all, shop],
      ),
    );
    start(async () => {
      const answer = await followShop(shop.id, on).catch(() => ({
        error: "We can't reach the market right now. Try again soon.",
      }));
      setError(answer?.error ?? "");
    });
  }

  return (
    <section aria-label="Shops you follow" className="bg-sky pt-18 pb-14">
      <div className="page-width">
        <h2 className="text-title">Shops you follow</h2>
        <p className="mt-2 mb-6">
          {shown.length ? (
            <>
              Press a stall to go in.
              <span className="pointer-coarse:hidden">
                {" "}
                Double-click it to stop following.
              </span>
            </>
          ) : (
            <>
              You follow no shops yet.{" "}
              <Link href="/" className="underline underline-offset-4">
                Walk down the street
              </Link>
            </>
          )}
        </p>
        <ul ref={list} className="flex flex-wrap items-end gap-6 max-sm:gap-4">
          {shown.map(({ shop, products }) => (
            <li key={shop.id} className="w-45 max-sm:w-[calc(50%-8px)]">
              <Link
                href={`/shops/${shop.handle}`}
                aria-label={shop.name}
                draggable={false}
                onClick={(event) => {
                  // The keyboard and a new tab don't click twice.
                  if (!event.detail || event.metaKey || event.ctrlKey) return;
                  event.preventDefault();
                  clearTimeout(going.current);
                  if (event.detail > 1) return follow(shop, false);
                  going.current = setTimeout(
                    () => router.push(`/shops/${shop.handle}`),
                    matchMedia("(pointer: coarse)").matches ? 0 : DOUBLE,
                  );
                }}
                className="block transition-transform duration-350 ease-settle hover:-translate-y-3.5"
              >
                <Stall
                  awning={shop.awning}
                  name={shop.name}
                  goods={products}
                  closed={shop.closed}
                />
              </Link>
              <button
                type="button"
                aria-label={`Stop following ${shop.name}`}
                onClick={() => follow(shop, false)}
                className="mx-auto mt-2 block min-h-11 px-3 underline underline-offset-4"
              >
                Stop following
              </button>
            </li>
          ))}
        </ul>
        <div role="status" className="mt-4 min-h-11">
          {error ||
            (last && (
              <button
                type="button"
                onClick={() => follow(last, true)}
                className="min-h-11 rounded-full bg-ink/8 px-4.5 font-semibold hover:bg-ink/14"
              >
                Follow {last.name} again
              </button>
            ))}
        </div>
      </div>
    </section>
  );
}
