"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { Near } from "@/components/near";
import { Stall } from "@/components/stall";
import { TextField } from "@/components/text-field";
import { type AwningId, awnings, SIGN_LENGTH } from "@/lib/stalls";

const Stall3D = dynamic(() => import("./stall-3d"), { ssr: false });

type Props = {
  openShop: string;
  /** The percentage the market takes. */
  commission: number;
};

/** The visitor's own stall, which changes while they type. */
export function NewStall({ openShop, commission }: Props) {
  const [name, setName] = useState("");
  const [awning, setAwning] = useState<AwningId>("toys");
  const [live, setLive] = useState(false);
  const sign = name || "Your shop";
  const { dot } = awnings.find((a) => a.id === awning) ?? awnings[0];

  return (
    <section aria-label="Open a shop" className="overflow-hidden pt-20">
      <div className="page-width flex flex-wrap items-end gap-x-18 gap-y-8">
        <div className="flex-[1_1_420px] pb-20 max-sm:basis-full max-sm:pb-0">
          <h2 className="text-title">There is room for your stall</h2>
          <p className="mt-4 max-w-[44ch] text-[19px]">
            Type a name and see it on the sign. We look at each shop before it
            opens, and take {commission}% when something sells.
          </p>
          <div className="mt-6 flex max-w-130 flex-wrap items-center gap-2 [--color-field:var(--color-fill)]">
            <TextField
              label="Name of your shop"
              maxLength={SIGN_LENGTH}
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="off"
              className="flex-[1_1_240px]"
            />
            <Link
              href={openShop}
              className="inline-flex min-h-14 items-center rounded-full bg-ink px-6 font-semibold text-paper transition hover:bg-ink/85 active:scale-97"
            >
              Open a shop
            </Link>
          </div>
          {/* biome-ignore lint/a11y/useSemanticElements: a row of toggles, not form fields */}
          <div
            role="group"
            aria-label="Awning colour"
            className="mt-5 -ml-1.5 flex gap-1"
          >
            {awnings.map((a) => (
              <button
                key={a.id}
                type="button"
                aria-label={a.label}
                aria-pressed={a.id === awning}
                onClick={() => setAwning(a.id)}
                onMouseEnter={() => setAwning(a.id)}
                className="group grid size-12 place-items-center"
              >
                <span
                  className="size-8 rounded-full ring-ink ring-offset-3 ring-offset-paper transition-transform duration-300 ease-settle group-hover:scale-112 group-aria-pressed:ring-3"
                  style={{ background: a.dot }}
                />
              </button>
            ))}
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-95 flex-[0_1_380px]">
          <span className={`block ${live ? "opacity-0" : ""}`}>
            <Stall awning={awning} name={sign} />
          </span>
          <Near className="absolute -inset-x-[18%] -top-[4%] bottom-0">
            <Stall3D color={dot} name={sign} live={live} onLive={setLive} />
          </Near>
        </div>
      </div>
    </section>
  );
}
