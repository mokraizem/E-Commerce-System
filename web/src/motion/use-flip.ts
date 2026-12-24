import gsap from "gsap";
import { type RefObject, useCallback, useEffect } from "react";
import { flushSync } from "react-dom";
import { prefersReducedMotion } from "./reduced-motion";

type FlipPlugin = typeof import("gsap/Flip").Flip;
let Flip: FlipPlugin | undefined;

async function loadFlip() {
  Flip ??= (await import("gsap/Flip")).Flip;
  gsap.registerPlugin(Flip);
}

/**
 * Returns a function that makes a change and glides the grid's items to their new places.
 * Until the plugin has loaded, the change simply happens.
 */
export function useFlip(grid: RefObject<HTMLElement | null>) {
  useEffect(() => {
    loadFlip();
  }, []);

  return useCallback(
    (change: () => void) => {
      if (!Flip || !grid.current || prefersReducedMotion()) return change();
      const before = Flip.getState(grid.current.children);
      flushSync(change);
      Flip.from(before, {
        targets: grid.current.children,
        duration: 0.45,
        ease: "power2.out",
        onEnter: (items) =>
          gsap.fromTo(
            items,
            { opacity: 0, scale: 0.94 },
            { opacity: 1, scale: 1, duration: 0.3, clearProps: "all" },
          ),
      });
    },
    [grid],
  );
}
