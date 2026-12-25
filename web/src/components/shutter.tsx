"use client";

import { animate, useMotionValue, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef } from "react";
import type { Product } from "@/lib/market";
import type { AwningId } from "@/lib/stalls";
import { Stall } from "./stall";

/** How far it hangs down when the shop is open, so there is something to hold. */
const OPEN = 16;

type Props = {
  /** The name goes on the sign. */
  shop: { name: string; awning: AwningId };
  /** Stands on the counter. */
  goods?: Product[];
  down: boolean;
  onPull: (down: boolean) => void;
  /** What pulling it down and pushing it up does. */
  hints: { down: string; up: string };
};

/** A stall with a shutter that can be pulled down and pushed up. */
export function Shutter({ shop, goods, down, onPull, hints }: Props) {
  const rest = down ? 100 : OPEN;
  const drop = useMotionValue(rest);
  const y = useTransform(drop, (value) => `${value - 100}%`);
  const window = useRef<HTMLDivElement>(null);
  const start = useRef(rest);

  useEffect(() => {
    const move = animate(drop, rest, {
      type: "spring",
      bounce: down ? 0.15 : 0,
      duration: 0.5,
    });
    return () => move.stop();
  }, [drop, rest, down]);

  return (
    <div className="relative">
      <Stall awning={shop.awning} name={shop.name} goods={goods} />
      <div
        ref={window}
        className="absolute top-[22%] right-[14.5%] bottom-[37.6%] left-[14.3%] overflow-hidden"
      >
        <m.div
          style={{ y }}
          title={down ? hints.up : hints.down}
          onPanStart={() => {
            start.current = drop.get();
          }}
          onPan={(_, { offset }) => {
            const height = window.current?.clientHeight || 1;
            const next = start.current + (offset.y / height) * 100;
            drop.set(Math.min(100, Math.max(OPEN, next)));
          }}
          onPanEnd={() => {
            const pulled = drop.get() > (100 + OPEN) / 2;
            if (pulled === down) animate(drop, rest, { duration: 0.2 });
            else onPull(pulled);
          }}
          className="flex h-full cursor-grab touch-none flex-col justify-end border-b-6 border-[#3c464b] bg-[repeating-linear-gradient(#a9b4b8_0_10px,#8a979c_10px_12px)] pb-2 select-none active:cursor-grabbing"
        >
          <span className="mx-auto h-1.5 w-12 rounded-full bg-[#3c464b]" />
        </m.div>
      </div>
    </div>
  );
}
