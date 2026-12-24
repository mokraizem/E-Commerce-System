import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  pressed: boolean;
  onPress: () => void;
  /** A shop's chip takes the shop's own colours when pressed. */
  shop?: { color: string; onColor: string };
};

export function Chip({ children, pressed, onPress, shop }: Props) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onPress}
      style={
        pressed && shop
          ? { background: shop.color, color: shop.onColor }
          : undefined
      }
      className="min-h-11 rounded-full bg-fill px-4.5 font-semibold transition hover:bg-ink/16 active:scale-97 aria-pressed:bg-ink aria-pressed:text-paper"
    >
      {children}
    </button>
  );
}
