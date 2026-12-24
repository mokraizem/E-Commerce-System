"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TurningStall } from "@/components/turning-stall";
import type { Shop } from "@/lib/market";
import { handover } from "./handover";

/** A shop without products. A photo dropped here starts the first one. */
export function EmptyStall({ shop }: { shop: Shop }) {
  const router = useRouter();
  const [over, setOver] = useState(false);
  return (
    <section
      aria-label="Your products"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        handover.photos = [...event.dataTransfer.files];
        if (handover.photos.length) router.push("/vendor/products/new");
      }}
      className="flex min-h-svh flex-col justify-end overflow-hidden bg-sky pt-26"
    >
      <div className="page-width flex flex-wrap items-end gap-x-18 gap-y-8">
        <div className="min-w-0 grow-999 basis-105 self-center pt-6 pb-12 max-sm:basis-full max-sm:pb-0">
          <h1 className="text-[clamp(44px,5.6vw,76px)] leading-[0.96] font-extrabold tracking-[-0.035em] text-balance">
            Nothing on your counter yet
          </h1>
          <p className="mt-5 mb-6 max-w-[34ch] text-lead">
            <span className="pointer-coarse:hidden">
              Drop a photo of the first thing you sell onto the stall, or start
              with the form.
            </span>
            <span className="pointer-fine:hidden">
              Take a photo of the first thing you sell, and give it a price.
            </span>
          </p>
          <Link
            href="/vendor/products/new"
            className="inline-flex min-h-14 items-center rounded-full bg-ink px-7.5 text-[19px] font-semibold text-paper transition hover:bg-ink/85 active:scale-97"
          >
            Add your first product
          </Link>
        </div>
        <div
          className={`mx-auto w-full max-w-105 flex-[0_1_420px] transition-transform duration-400 ease-settle ${over ? "-translate-y-3" : ""}`}
        >
          <TurningStall shop={shop} goods={[]} />
        </div>
      </div>
    </section>
  );
}
