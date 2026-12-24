import { create } from "zustand";
import { persist } from "zustand/middleware";
import { products } from "./samples";

type Bag = {
  /** How many of each product, by product id. */
  items: Record<string, number>;
  add: (id: string) => void;
  empty: () => void;
};

/** Kept in the browser, so a visitor can fill it before signing in. */
export const useBag = create<Bag>()(
  persist(
    (set) => ({
      items: {},
      add: (id) => {
        if (!products.some((p) => p.id === id)) return;
        set(({ items }) => ({
          items: { ...items, [id]: (items[id] ?? 0) + 1 },
        }));
      },
      empty: () => set({ items: {} }),
    }),
    // The server doesn't know the bag, so it is read after the first render.
    { name: "bag", skipHydration: true },
  ),
);

export const countItems = (items: Bag["items"]) =>
  Object.values(items).reduce((sum, n) => sum + n, 0);
