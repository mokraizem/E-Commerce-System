"use client";

import * as m from "motion/react-m";
import { money } from "@/lib/market";

/** What the couriers brought this month. Orders with the courier can be dropped in it. */
export function CashTin({
  sum,
  isOver,
  isWanted,
}: {
  sum: number;
  isOver: boolean;
  /** An order for it is being dragged, so it comes into view. */
  isWanted: boolean;
}) {
  return (
    <section
      aria-label="Cash tin"
      data-stage="tin"
      data-over={isOver}
      data-wanted={isWanted}
      className="data-[wanted=true]:sticky data-[wanted=true]:bottom-4 mt-5 overflow-hidden rounded-[32px] bg-[#1f5a32] text-white outline-3 outline-transparent transition-[outline-color] data-[over=true]:outline-focus"
    >
      {/* The lid opens for an order. */}
      <m.div
        aria-hidden="true"
        initial={false}
        animate={{ rotate: isOver ? -2.5 : 0, y: isOver ? -5 : 0 }}
        transition={{ type: "spring", bounce: 0.4, duration: 0.5 }}
        className="h-4 origin-left bg-[#3f9150]"
      />
      <div className="flex flex-wrap items-center gap-x-10 gap-y-4 px-7 pt-5.5 pb-6.5 max-sm:px-5">
        <div className="flex-[1_1_300px] max-sm:basis-full">
          <h2 className="text-2xl leading-[1.2] font-bold tracking-[-0.01em]">
            Cash tin
          </h2>
          <p className="mt-1.5 max-w-[44ch] text-[19px]">
            The courier brings you the money.{" "}
            <span className="pointer-coarse:hidden">
              Drop an order here once you have it.
            </span>
            <span className="pointer-fine:hidden">
              Press “I have the cash” on the order once you have it.
            </span>
          </p>
        </div>
        <p className="text-right max-sm:text-left">
          <m.strong
            key={sum}
            initial={{ y: -14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", bounce: 0.45, duration: 0.5 }}
            className="block text-[64px] leading-none tracking-[-0.035em] tabular-nums"
          >
            {money(sum)}
          </m.strong>
          this month
        </p>
      </div>
    </section>
  );
}
