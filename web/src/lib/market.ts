import type { AwningId, Look } from "./stalls";

export type Shop = Look & {
  id: string;
  handle: string;
  name: string;
  awning: AwningId;
  /** Categories. */
  sells: string[];
  /** Days until a parcel leaves, and until it arrives. */
  packs?: number;
  arrives?: number;
  /** What delivery costs. */
  delivery?: number;
};

export type Product = {
  /** The shop's offer, which is what a customer buys. */
  id: string;
  name: string;
  price: number;
  /** The address of the photo, or nothing. */
  image: string;
  /** Centimetres. Only pictures without a background have it, so they can stand at their true size. */
  size?: { width: number; height: number };
  shop: Shop;
};

/** Centimetres. Taller things don't fit on the home page's shelf. */
export const SHELF_HEIGHT = 50;

export type Stocked = { shop: Shop; products: Product[] };

export const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;
