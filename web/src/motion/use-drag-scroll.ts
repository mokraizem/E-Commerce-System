import gsap from "gsap";
import { type RefObject, useEffect } from "react";
import { prefersReducedMotion } from "./reduced-motion";

/** Lets a mouse drag a sideways row and throw it. Fingers, keys and wheels already scroll it by themselves. */
export function useDragScroll(row: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = row.current;
    if (!element || !matchMedia("(pointer: fine)").matches) return;
    let gone = false;
    let stop = () => {};

    Promise.all([import("gsap/Draggable"), import("gsap/InertiaPlugin")]).then(
      ([{ Draggable }, { InertiaPlugin }]) => {
        if (gone) return;
        gsap.registerPlugin(Draggable, InertiaPlugin);
        // The row itself keeps its normal scrolling. Something out of sight is dragged, and the row follows it.
        const proxy = document.createElement("div");
        const follow = () => {
          element.scrollLeft = -Number(gsap.getProperty(proxy, "x"));
        };
        const [drag] = Draggable.create(proxy, {
          trigger: element,
          type: "x",
          inertia: !prefersReducedMotion(),
          dragClickables: true,
          allowContextMenu: true,
          zIndexBoost: false,
          cursor: "grab",
          activeCursor: "grabbing",
          onPressInit() {
            gsap.set(proxy, { x: -element.scrollLeft });
            this.applyBounds({
              minX: element.clientWidth - element.scrollWidth,
              maxX: 0,
            });
          },
          onDrag: follow,
          onThrowUpdate: follow,
        });
        stop = () => drag?.kill();
      },
    );

    return () => {
      gone = true;
      stop();
    };
  }, [row]);
}
