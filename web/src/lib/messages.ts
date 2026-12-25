import type { Shop } from "./market";

/** A product that someone points at in a message. */
export type Thing = { id: string; name: string; image: string };

export type Note = {
  id: string;
  mine: boolean;
  text: string;
  thing: Thing | null;
  at: string;
};

/** The last message of a conversation. */
type Last = { at: string; text: string; mine: boolean; is_new: boolean };

export type Talk = {
  shop: Shop;
  is_open: boolean;
  customer: string;
  /** The customer, like "Lina M." */
  name: string;
  /** The last order in this shop. */
  order: number | null;
  things: Thing[];
  notes: Note[];
};

export type ShopLine = { shop: Shop; last: Last };
export type CustomerLine = { customer: string; name: string; last: Last };

export const MESSAGE_LENGTH = 1000;
/** Answers a shop keeps to use again. */
export const MOST_ANSWERS = 20;
