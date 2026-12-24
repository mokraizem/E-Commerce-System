"use client";

import { useEffect, useRef } from "react";
import { animate } from "@/motion/anime";
import { prefersReducedMotion } from "@/motion/reduced-motion";

type Props = { price: string; name: string };

/** Hangs from a nail on the photo. It swings when it is touched and when the price changes. */
export function PriceTag({ price, name }: Props) {
  const tag = useRef<HTMLDivElement>(null);
  const swing = useRef<() => void>(undefined);
  const last = useRef(price);

  useEffect(() => {
    let running: ReturnType<typeof animate> | undefined;
    swing.current = () => {
      if (!tag.current || prefersReducedMotion()) return;
      running?.cancel();
      running = animate(tag.current, {
        rotate: [0, 9, -6, 4, -2, 0],
        duration: 1300,
        ease: "inOutSine",
      });
    };
    return () => {
      running?.cancel();
    };
  }, []);

  useEffect(() => {
    if (last.current !== price) swing.current?.();
    last.current = price;
  }, [price]);

  return (
    <div
      ref={tag}
      aria-hidden="true"
      onPointerEnter={() => swing.current?.()}
      className="absolute top-21 right-[clamp(20px,5vw,56px)] w-37.5 origin-[50%_19px] rounded-card-inner bg-sun px-3.5 pt-8.5 pb-4 text-center text-[#16140a]"
    >
      <span className="absolute top-3 left-1/2 -ml-1.75 size-3.5 rounded-full bg-[#16140a]" />
      <strong
        style={{ fontSize: Math.min(42, 200 / price.length) }}
        className="block leading-none font-extrabold tracking-[-0.03em]"
      >
        {price}
      </strong>
      <span className="mt-1.5 line-clamp-4 text-small leading-tight font-semibold wrap-anywhere">
        {name}
      </span>
    </div>
  );
}
