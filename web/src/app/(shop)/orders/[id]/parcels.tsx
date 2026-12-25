"use client";

import * as m from "motion/react-m";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Way } from "@/components/way";
import { arrival, inWords, money, plural, type SentParcel } from "@/lib/market";
import { nameOf, whereIs } from "@/lib/returns";
import { paintOf } from "@/lib/stalls";
import { useDay } from "@/lib/use-here";
import { Steps } from "../../bag/steps";
import { setArrived } from "../actions";

const SENT = 2;
const DOOR = 3;
const AWAY = "We can't reach the market right now. Try again soon.";

type Props = { order: string; parcels: SentParcel[]; isNew: boolean };

/** Every shop sends its own parcel, and each one can be followed. */
export function Parcels({ order, parcels, isNew }: Props) {
  const router = useRouter();
  const day = useDay();
  // The one that can arrive now matters most.
  const [open, setOpen] = useState(() =>
    Math.max(
      0,
      parcels.findIndex((p) => p.stage === SENT && !p.cancelled),
    ),
  );
  const [error, setError] = useState("");
  const tries = useRef(0);
  const waiting = parcels.some(
    (p) => !p.cash && !p.paid && !p.refunded && !p.cancelled,
  );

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

  async function say(parcel: SentParcel, arrived: boolean) {
    const answer = await setArrived(parcel.id, arrived).catch(() => ({
      error: AWAY,
    }));
    setError(answer.error ?? "");
    return !answer.error;
  }

  const shown = parcels[open];
  const total = parcels.reduce((sum, p) => sum + p.total, 0);
  return (
    <>
      {isNew && <Steps now="parcels" onBag={() => router.push("/bag")} />}
      <h1 className="mt-4 mb-2 text-display text-balance">
        {headline(parcels)}
      </h1>
      <p role="status" className="min-h-14 max-w-[56ch] text-[19px] sm:min-h-7">
        {isNew && "Your receipt is in your email. "}
        {shown && !shown.cancelled && shown.stage === SENT
          ? "Drag the parcel to your door when it comes, or press the button."
          : shown && canGoBack(shown)
            ? `You can send things back to ${shown.shop.name} until ${day(shown.back_until ?? "")}.`
            : "Press a parcel to see where it is."}
      </p>
      <p role="alert" className="font-semibold text-alert not-empty:mt-2">
        {error}
      </p>
      <ul className="mt-6 flex flex-col gap-3">
        {parcels.map((parcel, i) => (
          <Parcel
            key={parcel.number}
            order={order}
            parcel={parcel}
            isOpen={i === open}
            onPress={() => setOpen(i === open ? -1 : i)}
            onSay={(arrived) => say(parcel, arrived)}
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

const canGoBack = ({ back_until, items }: SentParcel) =>
  !!back_until &&
  new Date(back_until) > new Date() &&
  items.some((i) => i.left > 0);

const count = (number: number, word: string) =>
  `${inWords(number)} ${word}${number === 1 ? " is" : "s are"}`;

function headline(parcels: SentParcel[]) {
  const coming = parcels.filter((p) => !p.cancelled);
  if (!coming.length) return "This order was cancelled";
  const here = coming.filter((p) => p.stage === DOOR).length;
  if (here === coming.length)
    return here === 1 ? "Your parcel is here" : "Everything has arrived";
  const packing = coming.filter((p) => p.stage === 0).length;
  if (packing) return `${count(packing, "shop")} packing your order`;
  const away = coming.length - here;
  return here
    ? `${count(here, "parcel")} here, ${inWords(away).toLowerCase()} ${away === 1 ? "is" : "are"} on the way`
    : `${count(away, "parcel")} on the way to your door`;
}

const large =
  "inline-flex min-h-14 items-center justify-center rounded-full px-6 text-[19px] font-semibold transition active:scale-97";
const solid = `${large} bg-white text-[#15181a] hover:bg-white/85`;
const quiet = `${large} bg-current/16 hover:bg-current/26`;

type ParcelProps = {
  order: string;
  parcel: SentParcel;
  isOpen: boolean;
  onPress: () => void;
  onSay: (arrived: boolean) => Promise<boolean>;
};

function Parcel({ order, parcel, isOpen, onPress, onSay }: ParcelProps) {
  const { shop, items, delivery, total, cancelled, refunded, stage } = parcel;
  const { currency, number, cash, paid, arrived, returns } = parcel;
  const day = useDay();
  const [busy, setBusy] = useState(false);
  const press = async (isHere: boolean) => {
    setBusy(true);
    await onSay(isHere);
    setBusy(false);
  };
  const talk = `/messages?with=${shop.handle}`;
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
        className="flex min-h-17 w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-7 py-5 text-left text-lead font-bold hover:bg-current/8 max-sm:px-5"
      >
        <span>{shop.name}</span>
        <span>
          {cancelled
            ? "Cancelled"
            : stage === DOOR
              ? arrived
                ? `Arrived on ${day(arrived)}`
                : "Arrived"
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
        <div className="px-7 pb-7 max-sm:px-5">
          {cancelled ? (
            <p>
              This parcel won't be sent.
              {refunded && !cash && " You got your money back."}
            </p>
          ) : (
            <>
              <Way
                stops={[
                  !cash && (paid || refunded) ? "Paid" : "Ordered",
                  "Packed",
                  "On its way",
                  "At your door",
                ]}
                now={stage}
                tape={shop.dot}
                isHidden={!isOpen}
                onPull={stage === SENT ? () => onSay(true) : undefined}
                hint={stage === SENT ? "Drag it to your door" : undefined}
              />
              {cash && !paid && (
                <p className="mt-5 text-lead font-bold">
                  Have {money(total, currency)} in cash ready for the courier
                </p>
              )}
              <div className="mt-5 flex flex-wrap gap-2.5">
                {stage === SENT && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => press(true)}
                    className={solid}
                  >
                    It is here
                  </button>
                )}
                {canGoBack(parcel) && (
                  <Link
                    href={`/orders/${order}/back/${number}`}
                    className={solid}
                  >
                    Send something back
                  </Link>
                )}
                <Link href={talk} className={quiet}>
                  {stage === SENT ? "It hasn't come" : `Ask ${shop.name}`}
                </Link>
                {arrived && !returns.length && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => press(false)}
                    className={quiet}
                  >
                    Not here yet
                  </button>
                )}
              </div>
            </>
          )}
          {returns.map(({ id, number, state }) => (
            <Link
              key={id}
              href={`/returns/${id}`}
              className="mt-4 flex min-h-11 w-fit items-center font-semibold underline underline-offset-4"
            >
              Return {number}: {whereIs[state]}
            </Link>
          ))}
          <ul className="mt-7 flex flex-wrap gap-x-9 gap-y-4">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3.5">
                {item.image && (
                  <Image
                    src={item.image}
                    alt=""
                    width={128}
                    height={128}
                    className="size-16 flex-none rounded-card-inner bg-white object-cover"
                  />
                )}
                <span>
                  <strong className="block">
                    {nameOf({ ...item, count: 1 })}
                  </strong>
                  {item.count > 1 && `${item.count} times `}
                  {money(item.price, currency)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-5">
            Order {number}, {money(total, currency)}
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
