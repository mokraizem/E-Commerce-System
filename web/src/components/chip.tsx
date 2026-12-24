import * as m from "motion/react-m";
import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  pressed: boolean;
  onPress: () => void;
  /** A shop's chip takes the shop's own colours when pressed. */
  shop?: { color: string; onColor: string };
  /** Chips with the same row share one highlight, which slides to the pressed one. */
  row?: string;
};

export function Chip({ children, pressed, onPress, shop, row }: Props) {
  const colours = shop && { background: shop.color, color: shop.onColor };
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onPress}
      style={pressed ? (row ? { color: shop?.onColor } : colours) : undefined}
      className={`relative isolate min-h-11 flex-none rounded-full bg-fill px-4.5 font-semibold whitespace-nowrap transition hover:bg-ink/16 active:scale-97 aria-pressed:text-paper ${row ? "" : "aria-pressed:bg-ink"}`}
    >
      {row && pressed && (
        <m.span
          layoutId={row}
          transition={{ type: "spring", bounce: 0.18, duration: 0.45 }}
          className="absolute inset-0 -z-1 bg-ink"
          // Motion corrects the corners while it slides, if they are set here.
          style={{ borderRadius: 22, background: shop?.color }}
        />
      )}
      {children}
    </button>
  );
}
