import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import { inWords } from "@/lib/market";
import { nameOf } from "@/lib/returns";
import type { Chosen } from "./send-back";

type Props = {
  things: Chosen[];
  isOver: boolean;
  onTakeOut: (id: string) => void;
};

/** An open box. What is put in drops into it and looks out over the edge. */
export function Box({ things, isOver, onTakeOut }: Props) {
  const count = things.reduce((sum, t) => sum + t.count, 0);
  return (
    <div className="mx-auto w-full max-w-115">
      <div className="flex h-67.5 items-end justify-center px-9 max-sm:h-50">
        <AnimatePresence initial={false} mode="popLayout">
          {things.map(({ item }) => (
            <m.div
              key={item.id}
              layout
              initial={{ y: -160, opacity: 0, rotate: -8 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              exit={{ y: -160, opacity: 0, rotate: 6 }}
              transition={{ type: "spring", bounce: 0.3, duration: 0.6 }}
              className="-mx-2.5 -mb-6 min-w-0 flex-[0_1_210px]"
            >
              {/* The buttons on the left take it out as well. */}
              <Image
                src={item.image}
                alt={nameOf({ ...item, count: 1 })}
                title="Double-click to take it out"
                width={400}
                height={480}
                draggable={false}
                onDoubleClick={() => onTakeOut(item.id)}
                className="h-62.5 w-full rounded-card-inner bg-white object-cover ring-4 ring-(--tint) transition-transform duration-350 ease-settle hover:-translate-y-3.5 hover:-rotate-3 max-sm:h-45"
              />
            </m.div>
          ))}
        </AnimatePresence>
      </div>
      <div
        className={`relative min-h-50 rounded-t-sm rounded-b-card-inner border-t-12 border-[#e0b685] bg-[#cf9f6b] px-7.5 py-7 text-[#1b1207] transition-transform duration-300 ease-settle max-sm:min-h-40 ${isOver ? "scale-103" : ""}`}
      >
        <strong className="block text-2xl leading-[1.2]">
          {count
            ? `${inWords(count)} thing${count === 1 ? "" : "s"} in the box`
            : "Drop it in here"}
        </strong>
        <span className="mt-1 block max-w-[26ch]">
          {count ? (
            <>
              <span className="pointer-coarse:hidden">
                Double-click something to take it out again.
              </span>
              <span className="pointer-fine:hidden">
                Press something above again to take it out.
              </span>
            </>
          ) : (
            "You can use the box it came in."
          )}
        </span>
      </div>
    </div>
  );
}
