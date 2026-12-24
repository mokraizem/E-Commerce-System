import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Product } from "./samples";

export type BagItem = { product: Product; count: number };

type Bag = {
  items: BagItem[];
  /** The product being dragged now, for the places it can be dropped on. */
  dragged?: Product;
  add: (product?: Product) => void;
  empty: () => void;
};

/** Kept in the browser, so a visitor can fill it before signing in. */
export const useBag = create<Bag>()(
  persist(
    (set) => ({
      items: [],
      add: (product) => {
        if (!product) return;
        set(({ items }) => ({
          items: items.some((i) => i.product.id === product.id)
            ? items.map((i) =>
                i.product.id === product.id ? { ...i, count: i.count + 1 } : i,
              )
            : [...items, { product, count: 1 }],
        }));
      },
      empty: () => set({ items: [] }),
    }),
    {
      name: "bag",
      version: 1,
      partialize: ({ items }) => ({ items }),
      // The server doesn't know the bag, so it is read after the first render.
      skipHydration: true,
    },
  ),
);

export const countItems = (items: BagItem[]) =>
  items.reduce((sum, i) => sum + i.count, 0);

export const countOf = (items: BagItem[], id: string) =>
  items.find((i) => i.product.id === id)?.count ?? 0;
