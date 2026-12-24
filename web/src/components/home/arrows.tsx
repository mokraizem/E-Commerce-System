import type { RefObject } from "react";
import { prefersReducedMotion } from "@/motion/reduced-motion";

type Props = {
  row: RefObject<HTMLElement | null>;
  back: string;
  further: string;
};

/** Moves a sideways row without dragging. */
export function Arrows({ row, back, further }: Props) {
  const move = (direction: 1 | -1) =>
    row.current?.scrollBy({
      left: direction * row.current.clientWidth * 0.6,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  return (
    <div className="flex gap-2">
      <Arrow label={back} onClick={() => move(-1)} path="M15 5l-7 7 7 7" />
      <Arrow label={further} onClick={() => move(1)} path="M9 5l7 7-7 7" />
    </div>
  );
}

type ArrowProps = { label: string; onClick: () => void; path: string };

function Arrow({ label, onClick, path }: ArrowProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-12 place-items-center rounded-full bg-[var(--arrow,light-dark(#ffffff,#3a565d))] transition hover:bg-ink hover:text-paper active:scale-94"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6">
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
