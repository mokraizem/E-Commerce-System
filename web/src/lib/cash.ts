/** One order that a shop got cash for, or gave cash back for. */
export type CashLine = {
  id: string;
  kind: "sale" | "back";
  /** The number of the order. */
  number: number;
  /** "Lina M." */
  who: string;
  /** What changed hands, and how much of it was for the goods. */
  cash: number;
  goods: number;
  /** The commission on it, below zero when money went back. */
  amount: number;
  note: string;
};

/** What a shop owes the market for orders that were paid at the door. */
export type ShopCash = {
  /** From here on customers can't choose cash in the shop. */
  limit: number;
  /** Where the shop sends the money, in the words of an admin. */
  where: string;
  owed: number;
  lines: CashLine[];
  /** The shop says that it sent this. */
  sent: { amount: number; at: string; lines: CashLine[] } | null;
  /** The cash that the shop got this month. */
  month: number;
};

export type Debt = {
  id: string;
  name: string;
  owed: number;
  /** Orders that it is for, and when the first of them was paid. */
  orders: number;
  since: string | null;
  sent: { amount: number; at: string } | null;
  paid_at: string | null;
  /** Orders with the courier for two weeks, without a word about their cash. */
  late: number;
};
export type MarketCash = { limit: number; where: string; shops: Debt[] };

/** What an admin can choose for the limit. */
export const LIMITS = { min: 100, max: 2000, step: 50 };
