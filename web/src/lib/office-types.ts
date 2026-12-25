import type { Address, Method } from "./market";
import type { Return } from "./returns";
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
  /** One line under the name. */
  caption: string;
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

/** How far an order is, in the order that it goes through them. */
export const orderStages = ["waiting", "packed", "sent", "delivered"] as const;
export type OrderStage = (typeof orderStages)[number];
export type OrderState = OrderStage | "cancelled";

/** What one shop sends to one customer. */
export type Order = {
  id: string;
  number: number;
  state: OrderState;
  at: string;
  shop: Subject;
  customer: { id: string | null; email: string };
  currency: string;
  total: number;
  delivery: number;
  /** The customer pays the shop at the door. */
  cash: boolean;
  paid: number;
  refunded: number;
  /** The payment was allowed, but never taken. */
  owed: boolean;
  address: Address;
  items: {
    id: string;
    name: string;
    finish: string | null;
    image: string;
    count: number;
    price: number;
  }[];
};
export type OrderQuery = {
  words: string;
  state?: OrderState;
  customer?: Subject;
};

/** A return that a shop and a customer don't agree about. */
export type Dispute = Return & {
  shop: Subject;
  customer: { name: string; email: string };
  /** The number of the order. */
  order: number;
  claim: string | null;
  claimed_by: "customer" | "shop" | null;
  /** What an admin asked the shop, until it answers. */
  question: string | null;
};

export type MarketMethod = {
  id: Method;
  on: boolean;
  /** A payment company handles it. */
  connected: boolean;
  /** No money moves. */
  test: boolean;
};

export type Admins = {
  /** The one who is looking. */
  me: string;
  admins: { id: string; email: string; since: string }[];
  invites: { id: string; email: string; token: string; until: string }[];
};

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
