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
  /** Days in which a customer can send something back. */
  returns?: number;
};

export type Product = {
  /** The shop's offer, which is what a customer buys. */
  id: string;
  /** The name in its address. The same thing in another shop has the same one. */
  handle: string;
  name: string;
  /** For products that come in several finishes. */
  finish?: string;
  /** Says so when it isn't new. */
  condition?: string;
  soldOut: boolean;
  price: number;
  /** The address of the photo, or nothing. */
  image: string;
  /** Centimetres. Only pictures without a background have it, so they can stand at their true size. */
  size?: { width: number; height: number };
  shop: Shop;
};

export type Variant = {
  id: string;
  /** The name of the finish. */
  name: string;
  image: string;
  /** The colour of the product, and one that it looks good in front of. */
  color?: string;
  backdrop?: string;
};

export type Offer = Product & { variant: string };

export type ProductPage = {
  handle: string;
  name: string;
  about: string;
  images: string[];
  /** The address of a 3D file. */
  model?: string;
  variants: Variant[];
  offers: Offer[];
  /** What else these shops sell. */
  more: Product[];
  /** Spare parts, and the shop that sells them. */
  parts: Product[];
};

export type Category = { handle: string; name: string };

export const sorts = {
  shop: "Shop",
  low: "Lowest price",
  fast: "Fastest delivery",
};

export type Filter = {
  category?: string;
  shop?: string;
  max?: number;
  sort: keyof typeof sorts;
};

export type Found = { products: Product[]; count: number };

/** A product's page, with this shop's offer already chosen. */
export const productPath = ({ handle, finish, shop }: Product) =>
  `/products/${handle}?${new URLSearchParams({ shop: shop.handle, ...(finish && { finish }) })}`;

export const withFinish = ({ name, finish }: Product) =>
  finish ? `${name}, ${finish.toLowerCase()}` : name;

export const arrival = (days: number) =>
  days === 1 ? "Arrives tomorrow" : `Arrives in ${days} days`;

/** What the market keeps of a sale, in percent. */
export type Rates = {
  usual: number;
  /** By category id, only for those with a rate of their own. */
  categories: Record<string, number>;
};

/** "$24" or "$24.50". Sums of prices are rounded to whole cents. */
export function dollars(amount: number) {
  const cents = Math.round(amount * 100);
  return `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
}

/** What one offer costs with delivery. */
export const totalOf = ({ price, shop }: Product) =>
  price + (shop.delivery ?? 0);

export const stateOf = ({ condition = "New", shop }: Product) =>
  shop.arrives === undefined
    ? condition
    : `${condition}, ${arrival(shop.arrives).toLowerCase()}`;

/** Centimetres. Taller things don't fit on the home page's shelf. */
export const SHELF_HEIGHT = 50;

export type Stocked = { shop: Shop; products: Product[] };

export const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;
