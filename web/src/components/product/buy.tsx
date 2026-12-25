"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";
import { Stepper } from "@/components/stepper";
import { countOf, mostOf, newOrder, useBag } from "@/lib/bag";
import { useCanShop } from "@/lib/can-shop";
import { money, type Offer, whyNot } from "@/lib/market";
import { useSignInWindow } from "@/lib/sign-in-window";

type Props = {
  offer: Offer;
  /** A customer is signed in. Others can fill a bag, but not buy. */
  canPay: boolean;
};

/** How many, into the bag or straight to paying. Once it is in the bag, the number is the bag's own. */
export function Buy({ offer, canPay }: Props) {
  const router = useRouter();
  const canShop = useCanShop();
  const openSignIn = useSignInWindow((w) => w.open);
  const { items, add, setCount } = useBag();
  const [wanted, setWanted] = useState(1);
  const wantsToPay = useRef(false);

  const most = mostOf(offer);
  const inBag = countOf(items, offer.id);
  const count = inBag || Math.min(wanted, most);
  const refused = whyNot(offer);
  const { delivery } = offer.shop;
  const total = money(offer.price * count + (delivery ?? 0));

  function pay() {
    if (canPay)
      return router.push(
        `/bag/pay?${new URLSearchParams({ buy: offer.id, count: String(count), order: newOrder() })}`,
      );
    wantsToPay.current = true;
    openSignIn();
  }
  // Whoever signed in to buy goes straight on to it.
  const go = useRef(pay);
  go.current = pay;
  useEffect(() => {
    if (!canPay || !wantsToPay.current) return;
    wantsToPay.current = false;
    go.current();
  }, [canPay]);

  if (!canShop)
    return (
      <p className="font-semibold">
        {total} {delivery === undefined ? "plus delivery" : "delivered"}. Admins
        look after the market and can't buy in it.
      </p>
    );
  if (refused)
    return (
      <Button disabled className="min-h-14! text-[19px]">
        {refused}
      </Button>
    );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <Stepper
          label={inBag ? "How many in your bag" : "How many"}
          thing={offer.name}
          value={count}
          least={inBag ? 0 : 1}
          most={most}
          onChange={(next) => {
            setWanted(Math.max(1, next));
            if (inBag) setCount(offer.id, next);
          }}
        />
        <span role="status">
          {inBag
            ? "In your bag"
            : offer.stock !== undefined &&
              offer.stock <= 5 &&
              `Only ${offer.stock} left`}
        </span>
      </div>
      <Button
        onClick={() => (inBag ? router.push("/bag") : add(offer, count))}
        className="min-h-14! text-[19px]"
      >
        {inBag
          ? `Go to your bag, ${inBag}`
          : `Add to bag, ${total} ${delivery === undefined ? "plus delivery" : "delivered"}`}
      </Button>
      {delivery !== undefined && (
        <Button
          look="quiet"
          onClick={pay}
          className="min-h-14! text-[19px]"
          title="Buys only this, and leaves your bag as it is"
        >
          Buy it now
        </Button>
      )}
    </div>
  );
}
