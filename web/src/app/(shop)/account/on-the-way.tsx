"use client";

import * as m from "motion/react-m";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Way } from "@/components/way";
import { arrival, inWords } from "@/lib/market";
import { nameOf } from "@/lib/returns";
import type { PastOrder, PastParcel } from "@/lib/shops";

const stops = { waiting: 0, packed: 1, sent: 2, delivered: 3, cancelled: 0 };
const list = new Intl.ListFormat("en", { type: "conjunction" });

type Props = { name: string; orders: PastOrder[] };

/** Every parcel that isn't at the door yet. */
export function OnTheWay({ name, orders }: Props) {
  const coming = orders.flatMap((order) =>
    order.parcels
      .filter((p) => ["waiting", "packed", "sent"].includes(p.state))
      .map((parcel) => ({ order: order.id, parcel })),
  );
  const [open, setOpen] = useState(0);
  const count = coming.length;
  return (
    <section
      aria-label="On the way"
      className="bg-[#f79fc3] pt-28 pb-16 text-[#2b0d19]"
    >
      <div className="page-width">
        <h1 className="text-display text-balance wrap-anywhere">
          {count
            ? `${inWords(count)} ${count === 1 ? "parcel is" : "parcels are"} on the way`
            : `Hello, ${name}`}
        </h1>
        {!count && (
          <p className="mt-4 text-[19px]">
            {orders.length
              ? "Nothing is on the way right now."
              : "What you buy shows up here, from the shop to your door."}
          </p>
        )}
        <ul className="mt-8 flex scheme-light flex-col gap-2 empty:hidden">
          {coming.map(({ order, parcel }, i) => (
            <Coming
              key={parcel.number}
              order={order}
              parcel={parcel}
              isOpen={open === i}
              onPress={() => setOpen(open === i ? -1 : i)}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}

type ComingProps = {
  order: string;
  parcel: PastParcel;
  isOpen: boolean;
  onPress: () => void;
};

function Coming({ order, parcel, isOpen, onPress }: ComingProps) {
  const { shop, items, state } = parcel;
  const image = items.find((i) => i.image)?.image;
  return (
    <li className="overflow-hidden rounded-card bg-white text-ink">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onPress}
        className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 py-4 pr-6 pl-4 text-left hover:bg-ink/4"
      >
        {image && (
          <Image
            src={image}
            alt=""
            width={128}
            height={128}
            className="size-16 flex-none rounded-card-inner object-cover"
          />
        )}
        <span className="min-w-0 flex-[1_1_180px]">
          <strong className="block text-lead leading-[1.25] wrap-anywhere">
            {list.format(items.map(nameOf))}
          </strong>
          From {shop.name}
        </span>
        <strong>{shop.arrives !== undefined && arrival(shop.arrives)}</strong>
      </button>
      <m.div
        initial={false}
        animate={{
          height: isOpen ? "auto" : 0,
          visibility: isOpen ? "visible" : "hidden",
        }}
        transition={{ duration: 0.35, ease: [0.3, 0.9, 0.4, 1] }}
      >
        <div className="px-4 pb-5">
          <Way
            stops={["Paid", "Packed", "On its way", "At your door"]}
            now={stops[state]}
            tape={shop.dot}
            isHidden={!isOpen}
          />
          <Link
            href={`/orders/${order}`}
            className="mt-3 inline-flex min-h-11 items-center px-2.5 font-semibold underline underline-offset-4"
          >
            {state === "sent" ? "Is it here? Say so" : "See the whole order"}
          </Link>
        </div>
      </m.div>
    </li>
  );
}
