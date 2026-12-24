import { type RefObject, useEffect, useState } from "react";

/**
 * A finger can't point at something without pressing it. So on touch screens
 * the item in the middle of a sideways row counts as pointed at. Gives its index, or -1.
 */
export function useMiddle(row: RefObject<HTMLElement | null>, count: number) {
  const [middle, setMiddle] = useState(-1);

  useEffect(() => {
    const element = row.current;
    if (!element || !count || !matchMedia("(hover: none)").matches) return;
    const find = () => {
      const { left, width } = element.getBoundingClientRect();
      const centre = left + width / 2;
      const away = [...element.children].map((item) => {
        const box = item.getBoundingClientRect();
        return Math.abs(box.left + box.width / 2 - centre);
      });
      setMiddle(away.indexOf(Math.min(...away)));
    };
    find();
    element.addEventListener("scroll", find, { passive: true });
    return () => element.removeEventListener("scroll", find);
  }, [row, count]);

  return middle;
}
