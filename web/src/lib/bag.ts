import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Product } from "./market";

export type BagItem = {
  product: Product;
  count: number;
  /** What it cost when it was put in, if that changed since. */
  was?: number;
  /** No longer for sale. */
  gone?: boolean;
};

/** The most of one thing in one order. */
export const MOST = 99;

type Bag = {
  items: BagItem[];
  /** Kept without buying it. */
  later: Product[];
  /** Names this order. Sending the same one twice buys once. */
  order: string;
  /** False until the browser's own bag has been read. */
  loaded: boolean;
  /** The product being dragged now, for the places it can be dropped on. */
  dragged?: Product;
  add: (product?: Product, count?: number) => void;
  setCount: (id: string, count: number) => void;
  /** Takes a product out, however many there are. */
  take: (id: string) => void;
  /** Moves a product out of the bag, to buy it another time. */
  keep: (id: string) => void;
  putBack: (id: string) => void;
  /** Brings these products up to date. What the market didn't return is no longer for sale. */
  refresh: (asked: string[], found: Product[]) => void;
  empty: () => void;
};

// Browsers have randomUUID only on secure pages, and a phone may open the market over plain http.
export const newOrder = () =>
  [...crypto.getRandomValues(new Uint32Array(4))]
    .map((n) => n.toString(16).padStart(8, "0"))
    .join("");

export const mostOf = ({ stock }: Product) => Math.min(MOST, stock ?? MOST);

/** Where the browser keeps the bag of someone who hasn't signed in. */
const VISITOR = "bag";

/** Kept in the browser, so a visitor can fill it before signing in. Everyone who signs in has their own. */
export const useBag = create<Bag>()(
  persist(
    (set, get) => {
      /** A bag with something else in it is another order. */
      const change = (part: Partial<Bag>) =>
        set({ ...part, order: newOrder() });
      const without = (id: string) =>
        get().items.filter((i) => i.product.id !== id);
      return {
        items: [],
        later: [],
        order: newOrder(),
        loaded: false,
        add: (product, count = 1) => {
          if (!product) return;
          const { items, later } = get();
          const isIn = items.some((i) => i.product.id === product.id);
          change({
            items: isIn
              ? items.map((i) =>
                  i.product.id === product.id
                    ? {
                        ...i,
                        count: Math.min(i.count + count, mostOf(product)),
                      }
                    : i,
                )
              : [
                  ...items,
                  { product, count: Math.min(count, mostOf(product)) },
                ],
            later: later.filter((p) => p.id !== product.id),
          });
        },
        setCount: (id, count) =>
          change({
            items: count
              ? get().items.map((i) =>
                  i.product.id === id
                    ? { ...i, count: Math.min(count, MOST) }
                    : i,
                )
              : without(id),
          }),
        take: (id) => change({ items: without(id) }),
        keep: (id) => {
          const item = get().items.find((i) => i.product.id === id);
          if (item)
            change({
              items: without(id),
              later: [...get().later, item.product],
            });
        },
        putBack: (id) => get().add(get().later.find((p) => p.id === id)),
        refresh: (asked, found) => {
          const now = (old: Product) => found.find((p) => p.id === old.id);
          set(({ items, later }) => ({
            items: items.map((item) => {
              const { product } = item;
              if (!asked.includes(product.id)) return item;
              const fresh = now(product);
              return fresh
                ? {
                    product: fresh,
                    count: item.count,
                    was:
                      fresh.price === product.price ? item.was : product.price,
                  }
                : { ...item, gone: true };
            }),
            later: later.map((product) => now(product) ?? product),
          }));
        },
        empty: () => change({ items: [] }),
      };
    },
    {
      name: VISITOR,
      // What another person had in it never stays.
      merge: (saved, now) => ({
        ...now,
        items: [],
        later: [],
        order: newOrder(),
        ...(saved as Partial<Bag> | undefined),
      }),
      version: 4,
      // Bags from before version 3 hold products in another shape, so they start empty.
      migrate: (old, version) => ({
        items: version === 3 ? (old as { items: BagItem[] }).items : [],
        later: [],
        order: newOrder(),
      }),
      partialize: ({ items, later, order }) => ({
        // A changed price is news only once.
        items: items.map(({ product, count }) => ({ product, count })),
        later,
        order,
      }),
      onRehydrateStorage: () => () => useBag.setState({ loaded: true }),
      // The server doesn't know the bag, so it is read after the first render.
      skipHydration: true,
    },
  ),
);

const open = (name: string) => {
  useBag.persist.setOptions({ name });
  useBag.persist.rehydrate();
};

/** Takes the bag of this person, or the visitor's. What someone put in before signing in goes along. */
export function openBag(person?: string) {
  open(VISITOR);
  if (!person) return;
  const { items, later } = useBag.getState();
  open(`${VISITOR}:${person}`);
  if (!items.length && !later.length) return;
  localStorage.removeItem(VISITOR);
  for (const { product, count } of items) useBag.getState().add(product, count);
  const mine = useBag.getState();
  const has = (id: string) =>
    [...mine.items.map((i) => i.product), ...mine.later].some(
      (p) => p.id === id,
    );
  useBag.setState({
    later: [...mine.later, ...later.filter((p) => !has(p.id))],
  });
}

export const countItems = (items: BagItem[]) =>
  items.reduce((sum, i) => sum + i.count, 0);

export const countOf = (items: BagItem[], id: string) =>
  items.find((i) => i.product.id === id)?.count ?? 0;

export type Parcel = {
  shop: Product["shop"];
  items: BagItem[];
  /** Without delivery. */
  goods: number;
};

/** What travels together: one parcel per shop. */
export const parcelsOf = (items: BagItem[]) =>
  Object.values(
    Object.groupBy(items, (i) => i.product.shop.id),
  ).flatMap<Parcel>((parcel) => {
    const shop = parcel?.[0]?.product.shop;
    if (!shop) return [];
    const goods = parcel.reduce((sum, i) => sum + i.product.price * i.count, 0);
    return { shop, items: parcel, goods };
  });

/** Why this can't be ordered as it is, or nothing. */
export function problemOf({ product, count, gone }: BagItem) {
  if (gone) return "No longer for sale.";
  if (product.shop.closed) return `${product.shop.name} is closed for now.`;
  if (product.soldOut) return "Sold out for now.";
  if (count > mostOf(product)) return `Only ${mostOf(product)} left.`;
}

export const canHaveMore = ({ product, count }: BagItem) =>
  count < mostOf(product);
