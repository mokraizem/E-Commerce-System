"use client";

import { useEffect, useRef } from "react";
import { dollars } from "@/lib/market";
import { animate } from "@/motion/anime";
import { prefersReducedMotion } from "@/motion/reduced-motion";

type Props = { value: number; label: string };

/** An amount of money that counts to its new value. Screen readers get only the final one. */
export default function Amount({ value, label }: Props) {
  const digits = useRef<HTMLSpanElement>(null);
  const shown = useRef({ value: 0 });

  useEffect(() => {
    const show = () => {
      if (digits.current)
        // Whole amounts count in whole dollars.
        digits.current.textContent = dollars(
          Number.isInteger(value)
            ? Math.round(shown.current.value)
            : shown.current.value,
        );
    };
    const count = animate(shown.current, {
      value,
      duration: prefersReducedMotion() ? 0 : 500,
      ease: "outCubic",
      onUpdate: show,
      onComplete: show,
    });
    return () => {
      count.cancel();
    };
  }, [value]);

  return (
    <output className="block">
      <span className="sr-only">
        {label}, {dollars(value)}
      </span>
      <span aria-hidden="true">
        <span ref={digits} className="tabular-nums" />
      </span>
    </output>
  );
}
