import type { VendorShop } from "./session";

/** How many rows a list shows at first, and adds each time. */
export const PAGE = 10;

export type Page<T> = { items: T[]; count: number };

export type Shop = VendorShop & { email: string; since: string };
export type ShopQuery = {
  words: string;
  status?: "open" | "paused" | "waiting";
  sort: "new" | "name";
};

export type Product = {
  id: string;
  name: string;
  about: string;
  image: string;
  onSale: boolean;
  /** The shop deleted it. */
  removed: boolean;
  /** Why an admin hid it. */
  hidden?: string;
  offers: { id: string; shop: string; finish: string; price: number }[];
};
/** Something a list can be narrowed down to. */
type Subject = { id: string; name: string };

export type ProductQuery = { words: string; shop?: Subject; hidden: boolean };

export type Customer = {
  id: string;
  name: string;
  email: string;
  since: string;
  /** Why an admin blocked them. */
  blocked?: string;
};
export type CustomerQuery = { words: string; blocked: boolean };

export type Category = {
  id: string;
  name: string;
  /** Hidden ones are not in the shop's filters. */
  shown: boolean;
  /** Its own commission. Without one the market's usual rate counts. */
  rate?: number;
};

/** The highest commission an admin can set, in percent. */
export const MOST = 50;

export type LogLine = {
  id: string;
  admin: string;
  action: string;
  subject: string;
  subjectId?: string;
  detail: string;
  at: string;
};
export type LogQuery = { subject?: Subject };
