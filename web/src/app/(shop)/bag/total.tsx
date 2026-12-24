"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import type { Parcel } from "@/lib/bag";

const Amount = dynamic(() => import("@/components/amount"), { ssr: false });

export const deliveryOf = (parcels: Parcel[]) =>
  parcels.reduce((sum, p) => sum + (p.shop.delivery ?? 0), 0);

export const sumOf = (parcels: Parcel[]) =>
  parcels.reduce((sum, p) => sum + p.goods, deliveryOf(parcels));

/** The dark panel beside the bag that always shows what it comes to. */
export function Total({
  label,
  parcels,
  children,
  below,
}: {
  label: string;
  parcels: Parcel[];
  children: ReactNode;
  below: ReactNode;
}) {
  return (
    <aside
      aria-label={label}
      className="flex-[1_1_320px] rounded-card bg-[light-dark(#15181a,#1f3b41)] p-7 text-white [--color-alert:#ffb3a6] [--color-focus:#ffce1f] lg:sticky lg:top-24"
    >
      {children}
      <p className="mt-6">Total</p>
      <div className="mb-6 text-[64px] leading-none font-extrabold tracking-[-0.03em]">
        <Amount value={sumOf(parcels)} label="Total" />
      </div>
      {below}
    </aside>
  );
}

/** White on the dark panel. */
export const onTotal =
  "min-h-14 w-full bg-white! text-[19px] text-[#15181a]! hover:bg-white/85! disabled:hover:bg-white!";
