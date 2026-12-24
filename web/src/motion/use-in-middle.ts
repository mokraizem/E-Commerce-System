import { useEffect, useRef } from "react";

/**
 * A finger can't point at something without pressing it. So on touch screens
 * whatever crosses the middle of the screen gets data-active="true", like a hover.
 */
export function useInMiddle<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !matchMedia("(hover: none)").matches) return;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        element.dataset.active = String(!!entry?.isIntersecting);
      },
      { rootMargin: "-45% 0px -54% 0px" },
    );
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);
  return ref;
}
