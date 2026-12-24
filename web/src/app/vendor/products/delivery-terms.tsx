"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/button";
import type { Delivery } from "@/lib/goods";
import { dollars, plural } from "@/lib/market";
import { saveDelivery } from "./actions";
import { DeliveryFields, toDelivery, toTexts } from "./delivery-fields";

const AWAY = "We can't reach the market right now. Try again soon.";

const say = ({ fee, packs, arrives }: Delivery) =>
  `${fee ? `Delivery costs ${dollars(fee)}` : "Delivery is free"}. You pack in ${plural(packs, "day")}, and it arrives in ${plural(arrives, "day")}.`;

/** What a customer pays for a parcel from this shop. */
export function DeliveryTerms({ delivery }: { delivery: Delivery | null }) {
  // Nobody can order before this is known, so then it is open from the start.
  const [open, setOpen] = useState(!delivery);
  const [texts, setTexts] = useState(() => toTexts(delivery));
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  return (
    <section
      aria-label="Delivery from your shop"
      className="mt-8 border-t border-ink/15 pt-7"
    >
      <h2 className="text-2xl leading-[1.2] font-bold tracking-[-0.01em]">
        Delivery from your shop
      </h2>
      {open ? (
        <form
          noValidate
          onInput={() => setError("")}
          onSubmit={(event) => {
            event.preventDefault();
            start(async () => {
              const result = await saveDelivery(toDelivery(texts)).catch(
                () => ({ error: AWAY }),
              );
              setError(result.error ?? "");
              setOpen(result.error !== undefined);
            });
          }}
          className="max-w-140 [--color-field:var(--color-fill)]"
        >
          <p className="mt-1 mb-3">
            {delivery
              ? "It counts for everything you sell."
              : "Say this once, so people can order. It counts for everything you sell."}
          </p>
          <DeliveryFields value={texts} onChange={setTexts} />
          <p role="alert" className="my-2 min-h-6.25 font-semibold text-alert">
            {error}
          </p>
          <Button type="submit" disabled={busy}>
            {busy ? "One moment" : "Save delivery"}
          </Button>
        </form>
      ) : (
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
          <p>{delivery && say(delivery)}</p>
          <Button look="quiet" onClick={() => setOpen(true)}>
            Change
          </Button>
        </div>
      )}
    </section>
  );
}
