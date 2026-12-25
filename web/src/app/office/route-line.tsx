"use client";

import { animate, useMotionValue, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef } from "react";
import { type OrderStage, orderStages } from "@/lib/office-types";

export const stageNames: Record<OrderStage, string> = {
  waiting: "To pack",
  packed: "Packed",
  sent: "With the courier",
  delivered: "At the door",
};

const last = orderStages.length - 1;

/** A parcel can go back to be packed again, but not once the courier has it. */
const canMove = (from: number, to: number) =>
  from !== to && (from < 2 ? to < 3 : from === 2 && to === 3);

type Props = {
  stage: OrderStage;
  busy: boolean;
  onMove: (to: OrderStage) => void;
};

/** The way from the shop to the door. The parcel can be dragged along it, or sent on by pressing a stop. */
export function Route({ stage, busy, onMove }: Props) {
  const now = orderStages.indexOf(stage);
  const line = useRef<HTMLDivElement>(null);
  const place = useMotionValue(now);
  const left = useTransform(place, (value) => `${(value / last) * 100}%`);
  const lean = useMotionValue(0);
  const start = useRef(now);

  const rest = () =>
    animate(place, now, { type: "spring", bounce: 0.2, duration: 0.6 });
  // While a move is saved the parcel waits where it was dropped.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a refused move ends with busy, and the parcel goes back
  useEffect(() => {
    if (busy) return;
    const move = rest();
    return () => move.stop();
  }, [now, busy]);

  return (
    <div className="px-14 pt-14 pb-1 max-sm:px-7">
      <div ref={line} className="relative h-1.5 rounded-full bg-ink/15">
        <m.div
          style={{ width: left }}
          className="h-full rounded-full bg-[#1f7a41]"
        />
        <m.div
          title={now < last ? "Drag the parcel along" : undefined}
          style={{ left, rotate: lean }}
          onPanStart={() => {
            start.current = place.get();
          }}
          onPan={(_, { offset, velocity }) => {
            if (busy || now === last) return;
            const width = line.current?.clientWidth || 1;
            const next = start.current + (offset.x / width) * last;
            place.set(Math.min(last, Math.max(0, next)));
            lean.set(Math.max(-10, Math.min(10, velocity.x / 60)));
          }}
          onPanEnd={() => {
            animate(lean, 0, { duration: 0.25 });
            if (busy || now === last) return;
            const to = Math.round(place.get());
            if (!canMove(now, to)) return void rest();
            animate(place, to, { duration: 0.2 });
            onMove(orderStages[to]);
          }}
          className={`absolute bottom-0.5 -ml-6 h-9 w-12 touch-none rounded-[5px] border-2 border-[#7c5426] bg-[#d9a566] select-none ${now < last ? "cursor-grab active:cursor-grabbing" : ""}`}
        >
          {/* The tape on the box. */}
          <span className="absolute inset-y-0 left-1/2 w-2 -translate-x-1/2 bg-[#f3dcb6]" />
        </m.div>
      </div>
      <ol className="relative mt-1 h-13">
        {orderStages.map((to, i) => (
          <li
            key={to}
            style={{ left: `${(i / last) * 100}%` }}
            className="absolute -translate-x-1/2"
          >
            <button
              type="button"
              aria-current={i === now ? "step" : undefined}
              aria-label={
                i === now ? stageNames[to] : `Move to: ${stageNames[to]}`
              }
              disabled={busy || !canMove(now, i)}
              onClick={() => onMove(to)}
              className="min-h-11 rounded-full px-3 sm:whitespace-nowrap text-center font-semibold transition enabled:underline enabled:decoration-2 enabled:underline-offset-4 enabled:hover:bg-ink/9 disabled:text-muted aria-current:text-ink aria-current:opacity-100 max-sm:w-19 max-sm:px-0 max-sm:text-small max-sm:leading-tight"
            >
              {stageNames[to]}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
