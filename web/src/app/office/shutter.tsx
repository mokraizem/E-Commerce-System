import { animate, useMotionValue, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef } from "react";
import { Stall } from "@/components/stall";
import type { Shop } from "@/lib/office-types";

/** How far it hangs down when the shop is open, so there is something to hold. */
const OPEN = 16;

type Props = {
  shop: Pick<Shop, "name" | "awning">;
  down: boolean;
  onPull: (down: boolean) => void;
};

/** The shop's stall with a shutter. Pulling it down pauses the shop, pushing it up opens it. */
export function Shutter({ shop, down, onPull }: Props) {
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
      <Stall awning={shop.awning} name={shop.name} />
      <div
        ref={window}
        className="absolute top-[22%] right-[14.5%] bottom-[39%] left-[14.3%] overflow-hidden"
      >
        <m.div
          style={{ y }}
          title={down ? "Push up to open the shop" : "Pull down to pause"}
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
