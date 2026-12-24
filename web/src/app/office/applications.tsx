"use client";

import { type ReactNode, useState, useTransition } from "react";
import { approveShop, declineShop, type Result } from "@/app/actions";
import { Stall } from "@/components/stall";
import type { VendorShop } from "@/lib/session";
import { Reason, SHEET } from "./parts";

const STALL_TYPE = "application/x-market-stall";

const reasons = [
  "The photos are unclear",
  "We can't tell if the goods are yours",
  "These goods are not allowed here",
  "We could not reach you",
];

const checks = [
  "The products are real and theirs to sell",
  "Photos and sizes are clear",
  "They can be reached by phone and email",
];

/** Shops that wait for an admin, the oldest first. */
export function Applications({ shops }: { shops: VendorShop[] }) {
  const [last, setLast] = useState("");
  const [shop] = shops;
  const count = shops.length;

  return (
    <section
      id="applications"
      aria-label="Applications"
      className="bg-sky pt-26"
    >
      <div className="page-width">
        <h1 className="text-display text-balance">
          {count === 0 && "No shops are waiting"}
          {count === 1 && "1 shop wants to open"}
          {count > 1 && `${count} shops want to open`}
        </h1>
        <p role="status" className="mt-3 text-[19px]">
          {last ||
            (shop
              ? "Tick what you have checked, then approve or decline. You can also drag the stall onto a button."
              : "New applications show up here.")}
        </p>
        {shop ? (
          <Application key={shop.id} shop={shop} onDone={setLast} />
        ) : (
          <div className="h-14" />
        )}
      </div>
      <div className="h-14 border-t-8 border-[light-dark(#c3beb4,#3a565d)] bg-pavement" />
    </section>
  );
}

function Application({
  shop,
  onDone,
}: {
  shop: VendorShop;
  onDone: (note: string) => void;
}) {
  const [error, setError] = useState("");
  const [declining, setDeclining] = useState(false);
  const [busy, start] = useTransition();

  const send = (action: () => Promise<Result>, note: string) =>
    start(async () => {
      const result = await action();
      if (result?.error) setError(result.error);
      else onDone(note);
    });
  const approve = () =>
    send(() => approveShop(shop.id), `${shop.name} is open.`);

  return (
    <article
      aria-label={shop.name}
      className="mt-8 flex flex-wrap items-end gap-x-18 gap-y-6"
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: dragging is an extra, the button does the same */}
      <div
        draggable
        title="Drag onto Approve or Decline"
        onDragStart={(event) => event.dataTransfer.setData(STALL_TYPE, shop.id)}
        className="mx-auto w-full max-w-82 cursor-grab active:cursor-grabbing"
      >
        <Stall awning={shop.awning} name={shop.name} priority />
      </div>
      <div className="min-w-0 grow-999 basis-115 pb-12 max-sm:basis-full">
        <h2 className="text-title wrap-anywhere">{shop.name}</h2>
        <p className="mt-2 font-semibold">{shop.sells.join(", ")}</p>
        <p className="mt-2 max-w-[46ch] text-[19px] wrap-anywhere">
          {shop.about}
        </p>
        <div className="my-5 flex flex-col">
          {checks.map((text) => (
            <label key={text} className="flex min-h-12 items-center gap-3.5">
              <input type="checkbox" className="size-5.5 accent-ink" />
              {text}
            </label>
          ))}
        </div>
        {declining ? (
          <Reason
            title="What should they fix?"
            label="The shop will read this"
            reasons={reasons}
            className={SHEET}
            button="Decline and send this"
            onBack={() => setDeclining(false)}
            onSend={(reason) => declineShop(shop.id, reason)}
            onSent={() =>
              onDone(
                `${shop.name} was declined. They have your reason by email.`,
              )
            }
          />
        ) : (
          <div className="flex flex-wrap gap-3">
            <DropButton
              disabled={busy}
              onPress={approve}
              className="bg-[#1f5a32] text-white"
            >
              {busy ? "One moment" : "Approve"}
            </DropButton>
            <DropButton
              disabled={busy}
              onPress={() => setDeclining(true)}
              className="bg-raised"
            >
              Decline
            </DropButton>
          </div>
        )}
        <p role="alert" className="mt-2 min-h-6.25 font-semibold text-alert">
          {error}
        </p>
      </div>
    </article>
  );
}

type DropButtonProps = {
  children: ReactNode;
  disabled: boolean;
  onPress: () => void;
  className: string;
};

/** A large button that the stall can also be dropped on. */
function DropButton({
  children,
  disabled,
  onPress,
  className,
}: DropButtonProps) {
  const [over, setOver] = useState(false);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onPress}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(STALL_TYPE)) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        onPress();
      }}
      className={`min-h-21 flex-[1_1_200px] rounded-card text-[21px] font-bold transition-transform duration-300 ease-settle disabled:opacity-60 ${over ? "scale-105" : ""} ${className}`}
    >
      {children}
    </button>
  );
}
