"use client";

import * as m from "motion/react-m";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { arrival, money, plural, type SentParcel } from "@/lib/market";
import { paintOf } from "@/lib/stalls";
import { animate, stagger } from "@/motion/anime";
import { prefersReducedMotion } from "@/motion/reduced-motion";
import { Steps } from "../../bag/steps";

const DOOR = 3;

type Props = { parcels: SentParcel[]; isNew: boolean };

/** Every shop sends its own parcel, and each one can be followed. */
export function Parcels({ parcels, isNew }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(0);
  const tries = useRef(0);
  const waiting = parcels.some((p) => !p.paid && !p.refunded && !p.cancelled);

  // The payment is shared out between the shops a moment after the order.
  // biome-ignore lint/correctness/useExhaustiveDependencies: every answer brings new parcels
  useEffect(() => {
    if (!isNew || !waiting || tries.current > 4) return;
    const timer = setTimeout(() => {
      tries.current++;
      router.refresh();
    }, 1000);
    return () => clearTimeout(timer);
  }, [parcels]);

  const total = parcels.reduce((sum, p) => sum + p.total, 0);
  return (
    <>
      {isNew && <Steps now="parcels" onBag={() => router.push("/bag")} />}
      <h1 className="mt-4 mb-2 text-display text-balance">
        {headline(parcels)}
      </h1>
      <p className="text-[19px]">
        {isNew && "Your receipt is in your email. "}
        Press a parcel to see where it is.
      </p>
      <ul className="mt-8 flex flex-col gap-3">
        {parcels.map((parcel, i) => (
          <Parcel
            key={parcel.number}
            parcel={parcel}
            isOpen={i === open}
            onPress={() => setOpen(i === open ? -1 : i)}
          />
        ))}
      </ul>
      <p className="mt-6 text-[19px] font-semibold">
        {money(total, parcels[0]?.currency)} for{" "}
        {plural(parcels.length, "parcel")}, with delivery
      </p>
    </>
  );
}

function headline(parcels: SentParcel[]) {
  const coming = parcels.filter((p) => !p.cancelled);
  if (!coming.length) return "This order was cancelled";
  if (coming.every((p) => p.stage === DOOR)) return "Everything has arrived";
  const packing = coming.filter((p) => p.stage === 0).length;
  if (!packing)
    return `${plural(coming.length, "parcel")} on the way to your door`;
  return `${packing === 1 ? "One shop is" : `${packing} shops are`} packing your order`;
}

type ParcelProps = {
  parcel: SentParcel;
  isOpen: boolean;
  onPress: () => void;
};

function Parcel({ parcel, isOpen, onPress }: ParcelProps) {
  const { shop, items, delivery, total, cancelled, refunded, stage } = parcel;
  const { currency } = parcel;
  return (
    <li
      style={paintOf(shop)}
      data-open={isOpen}
      className="overflow-hidden rounded-card bg-(--tint) transition-colors duration-300 data-[open=true]:bg-(--shop) data-[open=true]:text-(--on-shop)"
    >
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onPress}
        className="flex min-h-17 w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-6 py-5 text-left text-lead font-bold hover:bg-current/8"
      >
        <span>{shop.name}</span>
        <span>
          {cancelled
            ? "Cancelled"
            : stage === DOOR
              ? "Arrived"
              : shop.arrives !== undefined && arrival(shop.arrives)}
        </span>
      </button>
      <m.div
        initial={false}
        animate={{
          height: isOpen ? "auto" : 0,
          opacity: isOpen ? 1 : 0,
          visibility: isOpen ? "visible" : "hidden",
        }}
        transition={{ duration: 0.35, ease: [0.3, 0.9, 0.4, 1] }}
      >
        <div className="px-6 pb-6">
          {cancelled ? (
            <p>
              This parcel won't be sent.
              {refunded && " You got your money back."}
            </p>
          ) : (
            <Way parcel={parcel} isOpen={isOpen} />
          )}
          <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
            {items.map(({ id, name, finish, image, count, price }) => (
              <li key={id} className="flex items-center gap-3">
                {image && (
                  <span className="grid size-16 flex-none place-items-center rounded-card-inner bg-white">
                    <Image
                      src={image}
                      alt=""
                      width={128}
                      height={128}
                      className="size-13 rounded-[10px] object-contain"
                    />
                  </span>
                )}
                <span>
                  <strong className="block">
                    {finish ? `${name}, ${finish.toLowerCase()}` : name}
                  </strong>
                  {count > 1 && `${count} times `}
                  {money(price, currency)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-5">
            Order {parcel.number}, {money(total, currency)}
            {delivery > 0 && ` with ${money(delivery, currency)} delivery`}.{" "}
            <Link
              href={`/shops/${shop.handle}`}
              className="inline-flex min-h-11 items-center underline underline-offset-3"
            >
              Visit {shop.name}
            </Link>
          </p>
        </div>
      </m.div>
    </li>
  );
}

/** The four stops of a parcel. The line draws itself up to where it is now. */
function Way({
  parcel: { paid, stage },
  isOpen,
}: {
  parcel: SentParcel;
  isOpen: boolean;
}) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const lines = list.current?.querySelectorAll("[data-line]");
    if (!isOpen || !lines?.length || prefersReducedMotion()) return;
    const drawing = animate(lines, {
      scaleX: [0, 1],
      duration: 420,
      delay: stagger(220, { start: 150 }),
      ease: "outCubic",
    });
    return () => {
      drawing.revert();
    };
  }, [isOpen]);

  const stops = [
    paid ? "Paid" : "Ordered",
    "Packed",
    "On its way",
    "At your door",
  ];
  return (
    <ol ref={list} className="mt-1 flex gap-2">
      {stops.map((stop, i) => (
        <li
          key={stop}
          aria-current={i === stage ? "step" : undefined}
          className={`relative flex-1 pt-4 max-sm:text-small ${i <= stage ? "font-semibold" : ""}`}
        >
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1.5 rounded-full bg-current/25"
          />
          {i <= stage && (
            <span
              aria-hidden="true"
              data-line
              className="absolute inset-x-0 top-0 h-1.5 origin-left rounded-full bg-current"
            />
          )}
          {stop}
        </li>
      ))}
    </ol>
  );
}
