"use client";

import {
  type CSSProperties,
  type PointerEvent,
  useEffect,
  useRef,
} from "react";
import { animate } from "@/motion/anime";
import { prefersReducedMotion } from "@/motion/reduced-motion";

type Props = {
  /** Its four stops, and the one where the box is now. */
  stops: string[];
  now: number;
  /** The tape on the box. */
  tape: string;
  /** Out of sight, so the box waits before it moves. */
  isHidden?: boolean;
  /** Lets people pull the box to the next stop. Answers whether it may stay there. */
  onPull?: () => Promise<boolean>;
  hint?: string;
};

/** Share of the way to the next stop after which the box goes on by itself. */
const FAR = 0.65;

/** The way of a parcel: a line with its stops, and the box that travels along it. */
export function Way({ stops, now, tape, isHidden, onPull, hint }: Props) {
  const way = useRef<HTMLDivElement>(null);
  /** Where the box is drawn, in percent. */
  const at = useRef(0);
  const pulledFrom = useRef<number>(undefined);
  const last = stops.length - 1;
  const place = (now / last) * 100;
  const next = ((now + 1) / last) * 100;

  function put(to: number) {
    at.current = to;
    way.current?.style.setProperty("--at", `${to}%`);
  }
  function glide(to: number) {
    if (prefersReducedMotion()) return put(to);
    const from = { at: at.current };
    animate(from, {
      at: to,
      duration: 420 + Math.abs(to - at.current) * 6,
      ease: "outBack(1.1)",
      onUpdate: () => {
        // Someone took hold of it.
        if (pulledFrom.current === undefined) put(from.at);
      },
    });
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: it moves when its place does
  useEffect(() => {
    if (isHidden) at.current = 0;
    else glide(place);
  }, [place, isHidden]);

  function pull(event: PointerEvent<HTMLElement>) {
    const line = way.current?.getBoundingClientRect();
    if (pulledFrom.current === undefined || !line) return;
    const moved = ((event.clientX - pulledFrom.current) / line.width) * 100;
    put(Math.max(place, Math.min(next, place + moved)));
  }
  async function letGo() {
    if (pulledFrom.current === undefined) return;
    pulledFrom.current = undefined;
    const isFar = at.current - place > (next - place) * FAR;
    glide(isFar ? next : place);
    if (isFar && onPull && !(await onPull())) glide(place);
  }

  return (
    <div className="mx-6.5 pt-15.5">
      <div
        ref={way}
        style={{ "--at": `${place}%`, "--tape": tape } as CSSProperties}
        className="relative h-1.5 rounded-full bg-current/28"
      >
        <span
          aria-hidden="true"
          data-line
          className="absolute inset-y-0 left-0 w-(--at) rounded-full bg-current"
        />
        <span
          aria-hidden="true"
          data-box
          title={hint}
          onPointerDown={(event) => {
            if (!onPull) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            pulledFrom.current = event.clientX;
          }}
          onPointerMove={pull}
          onPointerUp={letGo}
          onPointerCancel={letGo}
          className={`absolute bottom-0.75 left-(--at) -ml-8 h-12.5 w-16 rounded-t-sm rounded-b-lg border-t-7 border-[#e0b685] bg-[#cf9f6b] select-none ${onPull ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
        >
          <span className="absolute -top-1.75 right-3 bottom-0 w-2.75 bg-(--tape)" />
        </span>
      </div>
      <ol className="relative mt-3.5 h-12.5 leading-[1.25] max-sm:text-small">
        {stops.map((stop, i) => (
          <li
            key={stop}
            aria-current={i === now ? "step" : undefined}
            style={{ left: `${(i / last) * 100}%` }}
            className={`absolute w-max max-w-[clamp(64px,10vw,120px)] ${i === 0 ? "-translate-x-6.5" : i === last ? "-translate-x-[calc(100%-26px)] text-right" : "-translate-x-1/2 text-center"} ${i <= now ? "font-bold" : ""}`}
          >
            {stop}
          </li>
        ))}
      </ol>
    </div>
  );
}
