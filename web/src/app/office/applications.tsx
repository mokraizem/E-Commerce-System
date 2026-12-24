"use client";

import { useState, useTransition } from "react";
import { approveShop } from "@/app/actions";
import { SignOut } from "@/components/sign-out";
import { Stall } from "@/components/stall";
import type { VendorShop } from "@/lib/session";

const STALL_TYPE = "application/x-market-stall";

const checks = [
  "The products are real and theirs to sell",
  "Photos and sizes are clear",
  "They can be reached by phone and email",
];

/** Shops that wait for an admin, the oldest first. Declining joins this in the same step, once its screen is approved. */
export function Applications({ shops }: { shops: VendorShop[] }) {
  const [last, setLast] = useState("");
  const [shop] = shops;
  const count = shops.length;

  return (
    <main className="min-h-svh bg-sky pt-10">
      <div className="page-width">
        <div className="mb-8 flex items-center justify-between">
          <p className="font-extrabold">Market office</p>
          <SignOut />
        </div>
        <h1 className="text-display text-balance">
          {count === 0 && "No shops are waiting"}
          {count === 1 && "1 shop wants to open"}
          {count > 1 && `${count} shops want to open`}
        </h1>
        <p role="status" className="mt-3 text-[19px]">
          {last ||
            (shop
              ? "Tick what you have checked, then approve. You can also drag the stall onto the button."
              : "New applications show up here.")}
        </p>
        {shop && (
          <Application
            key={shop.id}
            shop={shop}
            onApproved={() => setLast(`${shop.name} is open.`)}
          />
        )}
      </div>
    </main>
  );
}

function Application({
  shop,
  onApproved,
}: {
  shop: VendorShop;
  onApproved: () => void;
}) {
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const [busy, start] = useTransition();

  const approve = () =>
    start(async () => {
      const result = await approveShop(shop.id);
      if (result?.error) setError(result.error);
      else onApproved();
    });

  return (
    <article
      aria-label={shop.name}
      className="mt-8 flex flex-wrap items-end gap-x-18 gap-y-6"
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: dragging is an extra, the button does the same */}
      <div
        draggable
        title="Drag onto Approve"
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
        <button
          type="button"
          disabled={busy}
          onClick={approve}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes(STALL_TYPE)) return;
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setOver(false);
            approve();
          }}
          className={`min-h-21 w-full max-w-100 rounded-card bg-[#1f5a32] text-[21px] font-bold text-white transition-transform duration-300 ease-settle disabled:opacity-60 ${over ? "scale-105" : ""}`}
        >
          {busy ? "One moment" : "Approve"}
        </button>
        <p role="alert" className="mt-2 min-h-6.25 font-semibold text-alert">
          {error}
        </p>
      </div>
    </article>
  );
}
