import { type PointerEvent as Press, useEffect, useRef } from "react";

/** A press that moves this far is a drag, not a click. */
const SLACK = 6;

/**
 * Lets rows be dragged up and down. A mouse can hold a row anywhere outside its controls.
 * A finger scrolls the page, so it needs the handle.
 */
export function useRowDrag(
  onMove: (id: string, over: string) => void,
  onEnd: () => void,
) {
  const wasDragged = useRef(false);
  const stop = useRef(() => {});
  const last = useRef({ onMove, onEnd });
  last.current = { onMove, onEnd };
  useEffect(() => () => stop.current(), []);

  function hold(id: string, start: number) {
    let y = start;
    let isDrag = false;
    // The rows change places in the page while they are dragged, so the window listens instead of a row.
    const listening = new AbortController();
    const { signal } = listening;
    stop.current = () => listening.abort();

    const move = (event: PointerEvent) => {
      isDrag ||= Math.abs(event.clientY - start) >= SLACK;
      if (!isDrag) return;
      wasDragged.current = true;
      const down = event.clientY - y;
      y = event.clientY;
      const row = document.querySelector(`[data-row="${id}"]`);
      const next =
        down > 0 ? row?.nextElementSibling : row?.previousElementSibling;
      if (!down || !(next instanceof HTMLElement) || !next.dataset.row) return;
      const box = next.getBoundingClientRect();
      const middle = box.top + box.height / 2;
      if (down > 0 ? y > middle : y < middle)
        last.current.onMove(id, next.dataset.row);
    };
    const end = () => {
      listening.abort();
      if (isDrag) last.current.onEnd();
      // The click that ends a drag comes right after it.
      setTimeout(() => {
        wasDragged.current = false;
      });
    };
    addEventListener("pointermove", move, { signal });
    addEventListener("pointerup", end, { signal });
    addEventListener("pointercancel", end, { signal });
  }

  return (id: string) => ({
    "data-row": id,
    onPointerDown: (event: Press<HTMLElement>) => {
      const target = event.target as HTMLElement;
      const canHold =
        target.closest("[data-handle]") ||
        (event.pointerType === "mouse" && !target.closest("button, input"));
      if (canHold && !event.button) hold(id, event.clientY);
    },
    onClickCapture: (event: { preventDefault: () => void }) => {
      if (wasDragged.current) event.preventDefault();
    },
  });
}
