"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

type Props = {
  children: ReactNode;
  /** Must reserve the height of the content, so nothing jumps when it arrives. */
  className: string;
};

/** Renders its content once it is within a screen's height of view. Pair it with next/dynamic. */
export function Near({ children, className }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!box.current) return;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setNear(true);
        watcher.disconnect();
      },
      { rootMargin: "100% 0px" },
    );
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  return (
    <div ref={box} className={className}>
      {near && children}
    </div>
  );
}
