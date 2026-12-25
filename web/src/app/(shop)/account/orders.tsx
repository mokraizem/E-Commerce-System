"use client";

import Image from "next/image";
import Link from "next/link";
import { buttonLook } from "@/components/button";
import { money, plural } from "@/lib/market";
import { whereIs } from "@/lib/returns";
import type { PastOrder } from "@/lib/shops";
import { useDay } from "@/lib/use-here";

const SHOWN = 4;

const list = new Intl.ListFormat("en", { type: "conjunction" });

/** Every order leads to its parcels, and to what can still go back. */
export function Orders({ orders }: { orders?: PastOrder[] }) {
  const day = useDay();
  return (
    <section
      id="orders"
      aria-labelledby="orders-title"
      className="min-w-0 grow-999 basis-140 scroll-mt-24 max-sm:basis-full"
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
        {orders?.map(({ id, placed, parcels }) => {
          const items = parcels.flatMap((p) => p.items).filter((i) => i.image);
          const total = parcels.reduce((sum, p) => sum + p.total, 0);
          const refunded = parcels.reduce((sum, p) => sum + p.refunded, 0);
          const currency = parcels[0]?.currency;
          const canGoBack = parcels.filter(
            (p) => p.back_until && new Date(p.back_until) > new Date(),
          );
          const boxes = parcels.flatMap((p) => p.returns);
          return (
            <li key={id} className="border-t border-ink/15 py-4 last:border-b">
              <Link
                href={`/orders/${id}`}
                className="group flex flex-wrap items-center gap-x-6 gap-y-3"
              >
                {/* The things lie on a pile, and spread when pointed at. */}
                <span className="flex w-46 flex-none items-center max-sm:w-full">
                  {items.slice(0, SHOWN).map(({ id, name, image }) => (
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
                <span className="min-w-0 flex-[1_1_220px]">
                  <strong className="block text-[19px] leading-snug wrap-anywhere group-hover:underline group-hover:underline-offset-4">
                    {plural(parcels.length, "parcel")} from{" "}
                    {list.format(parcels.map((p) => p.shop.name))}
                  </strong>
                  <time dateTime={placed}>Ordered on {day(placed)}</time>
                  {refunded > 0 && (
                    <span className="block">
                      {money(refunded, currency)} came back
                    </span>
                  )}
                </span>
                <span className="text-lead font-semibold tabular-nums">
                  {money(total, currency)}
                </span>
              </Link>
              {canGoBack.length + boxes.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
                  {canGoBack.map(({ number, shop }) => (
                    <Link
                      key={number}
                      href={`/orders/${id}/back/${number}`}
                      className={`${buttonLook("quiet")} max-w-full py-2 text-center whitespace-normal!`}
                    >
                      Send something back
                      {parcels.length > 1 && ` to ${shop.name}`}
                    </Link>
                  ))}
                  {boxes.map((box) => (
                    <Link
                      key={box.id}
                      href={`/returns/${box.id}`}
                      className="inline-flex min-h-11 items-center underline underline-offset-4"
                    >
                      Return {box.number}: {whereIs[box.state]}
                    </Link>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
