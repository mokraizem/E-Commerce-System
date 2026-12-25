import type { Shop } from "./market";

/** With one of the first three it is the shop's fault, and the shop pays the courier. */
export const reasons = {
  broken: "It arrived broken",
  wrong: "It is not what I ordered",
  different: "It looks different from the photos",
  mind: "I changed my mind",
};
export type ReasonId = keyof typeof reasons;
export const NOTE_LENGTH = 500;

/** Packed is with the customer, here is in the shop, asked waits for the market. */
export type ReturnState =
  "packed" | "sent" | "here" | "asked" | "done" | "refused";

export type ReturnedThing = {
  id: string;
  name: string;
  finish: string | null;
  image: string;
  price: number;
  count: number;
  reason: ReasonId;
  note: string;
  /** Of what is wrong with it. */
  photo: string;
};

export type Return = {
  id: string;
  number: string;
  state: ReturnState;
  currency: string;
  /** The order was paid at the door, so the shop gives the money back itself. */
  cash: boolean;
  /** What the things cost, and what the shop adds for the courier. */
  goods: number;
  post: number;
  sent_at: string | null;
  here_at: string | null;
  closed_at: string | null;
  /** What an admin wrote to explain the decision. */
  verdict: string | null;
  items: ReturnedThing[];
};

export type OwnReturn = Return & {
  shop: Shop;
  /** Where the box goes. Empty when the shop hasn't said. */
  address: string;
  /** The shop took so long that the market can decide. */
  can_ask: boolean;
  asked_by: "customer" | "shop" | null;
};

export type ShopReturn = Return & {
  /** "Lina M." */
  who: string;
  customer: string;
  /** What an admin wants to know. */
  question: string | null;
  claim: string | null;
};

export type ShopReturns = {
  returns: ShopReturn[];
  /** The shop's own rules. */
  days: number;
  address: string;
};

export const FEWEST_DAYS = 14;
export const MOST_DAYS = 60;

export const sumOf = ({ goods, post }: Return) =>
  Math.round((goods + post) * 100) / 100;

export const nameOf = ({
  name,
  finish,
  count = 1,
}: {
  name: string;
  finish?: string | null;
  count?: number;
}) =>
  `${count > 1 ? `${count} × ` : ""}${finish ? `${name}, ${finish.toLowerCase()}` : name}`;

/** How far a return is, for the customer. */
export const whereIs: Record<ReturnState, string> = {
  packed: "still with you",
  sent: "on its way back",
  here: "at the shop",
  asked: "the market is deciding",
  done: "you got your money back",
  refused: "closed without money back",
};
