"use client";

import { type PointerEvent, type ReactNode, useEffect, useRef } from "react";
import { animate } from "@/motion/anime";
import { prefersReducedMotion } from "@/motion/reduced-motion";

type Props = {
  /** The tape is all the way across. */
  isShut: boolean;
  color: string;
  /** Called when someone pulled it across. Answers whether it may stay shut. */
  onShut?: () => Promise<boolean>;
  /** The label on the box. */
  children: ReactNode;
};

/** The packed box. Pulling the tape across says that it was given to the courier. */
export function TapedBox({ isShut, color, onShut, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const at = useRef(isShut ? 100 : 0);
  const isPulling = useRef(false);
  const end = isShut ? 100 : 0;

  function put(to: number) {
    at.current = to;
    box.current?.style.setProperty("--tape", `${to}%`);
  }
  function glide(to: number) {
    if (prefersReducedMotion()) return put(to);
    const from = { at: at.current };
    animate(from, {
      at: to,
      duration: 400,
      ease: "outCubic",
      onUpdate: () => {
        if (!isPulling.current) put(from.at);
      },
    });
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the answer moves it
  useEffect(() => {
    if (at.current !== end) glide(end);
  }, [end]);

  function pull(event: PointerEvent<HTMLElement>) {
    const area = box.current?.getBoundingClientRect();
    if (!isPulling.current || !area) return;
    const part = ((event.clientX - area.left) / area.width) * 100;
    put(Math.max(0, Math.min(100, part)));
  }
  async function letGo() {
    if (!isPulling.current) return;
    isPulling.current = false;
    const isFar = at.current > 80;
    glide(isFar ? 100 : 0);
    if (isFar && onShut && !(await onShut())) glide(0);
  }

  return (
    <div
      ref={box}
      data-box
      style={{ "--tape": `${end}%` } as React.CSSProperties}
      className="relative h-85 w-full max-w-130 min-w-0 flex-[1_1_400px] rounded-t-md rounded-b-card-inner border-t-14 border-[#e0b685] bg-[#cf9f6b] select-none max-sm:basis-full"
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-14 border-t-3 border-[#a97c4b]"
      />
      <span
        aria-hidden="true"
        className="absolute top-8 left-0 h-12.5 w-(--tape)"
        style={{ background: color }}
      />
      {!isShut && (
        <span
          aria-hidden="true"
          data-roll
          title="Pull the tape across"
          onPointerDown={(event) => {
            if (!onShut) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            isPulling.current = true;
          }}
          onPointerMove={pull}
          onPointerUp={letGo}
          onPointerCancel={letGo}
          style={{ borderColor: color }}
          className="absolute top-4.5 left-[clamp(0px,calc(var(--tape)-22px),calc(100%-78px))] z-1 size-19.5 cursor-grab touch-none rounded-full border-20 bg-[#f3ead9] active:cursor-grabbing"
        />
      )}
      <div className="scheme-light absolute right-7 bottom-7 w-[min(290px,78%)] bg-white px-5 py-4.5 leading-[1.35] text-ink max-sm:right-5 max-sm:bottom-5">
        {children}
      </div>
    </div>
  );
}
