"use client";

import Image from "next/image";
import Link from "next/link";
import { money, plural } from "@/lib/market";
import type { PastOrder } from "@/lib/shops";
import { useHere } from "@/lib/use-here";

const SHOWN = 4;

const list = new Intl.ListFormat("en", { type: "conjunction" });

/** Every order leads to its parcels. */
export function Orders({ orders }: { orders?: PastOrder[] }) {
  const here = useHere();
  const day = new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "long",
    timeZone: here ? undefined : "UTC",
  });
  return (
    <section
      id="orders"
      aria-labelledby="orders-title"
      className="scroll-mt-24 pt-14"
    >
      <h2 id="orders-title" className="mb-5 text-title">
        Your orders
      </h2>
      {!orders && (
        <p role="alert" className="text-alert">
          Your orders didn't load. Try again in a moment.
        </p>
      )}
      {orders?.length === 0 && (
        <p className="text-lead">
          Nothing ordered yet.{" "}
          <Link href="/browse" className="underline underline-offset-4">
            See what the shops sell
          </Link>
        </p>
      )}
      <ul>
        {orders?.map(({ id, placed, currency, total, shops, items }) => (
          <li key={id} className="border-t border-ink/15 last:border-b">
            <Link
              href={`/orders/${id}`}
              className="group flex flex-wrap items-center gap-x-6 gap-y-3 py-4 sm:px-2 sm:hover:bg-ink/4"
            >
              {/* The things lie on a pile, and spread when pointed at. */}
              <span className="flex w-52 flex-none items-center max-sm:w-full">
                {items
                  .filter((i) => i.image)
                  .slice(0, SHOWN)
                  .map(({ id, name, image }) => (
                    <Image
                      key={id}
                      src={image}
                      alt=""
                      title={name}
                      width={144}
                      height={144}
                      className="size-18 rounded-card-inner bg-fill object-cover ring-3 ring-paper transition-[margin] duration-300 ease-settle not-first:-ml-10 group-hover:not-first:-ml-7 group-focus-visible:not-first:-ml-7"
                    />
                  ))}
              </span>
              <span className="min-w-0 flex-[1_1_240px]">
                <strong className="block text-[19px] leading-snug wrap-anywhere">
                  {plural(shops.length, "parcel")} from {list.format(shops)}
                </strong>
                <time dateTime={placed}>
                  Ordered on {day.format(new Date(placed))}
                </time>
              </span>
              <span className="text-lead font-semibold tabular-nums">
                {money(total, currency)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
