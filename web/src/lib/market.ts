import type { ReturnState } from "./returns";
import type { AwningId, Look } from "./stalls";

export type Shop = Look & {
  id: string;
  handle: string;
  name: string;
  awning: AwningId;
  /** The vendor closed it for a while. People can look, but not buy. */
  closed: boolean;
  /** Categories. */
  sells: string[];
  /** Days until a parcel leaves, and until it arrives. */
  packs?: number;
  arrives?: number;
  /** What delivery costs. */
  delivery?: number;
  /** Days in which a customer can send something back. */
  returns?: number;
  /** The ways to pay that the vendor turned on. */
  pays: Method[];
};

export type Method = "card" | "paypal" | "cash";
export const methods: Record<Method, string> = {
  card: "Card",
  paypal: "PayPal",
  cash: "Cash on delivery",
};

export type Product = {
  /** The shop's offer, which is what a customer buys. */
  id: string;
  /** The name in its address. The same thing in another shop has the same one. */
  handle: string;
  name: string;
  /** One line from the vendor. */
  caption?: string;
  /** For products that come in several finishes. */
  finish?: string;
  /** Says so when it isn't new. */
  condition?: string;
  soldOut: boolean;
  /** How many are left, if the shop counts them. */
  stock?: number;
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
  caption: string;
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

export type Address = {
  name: string;
  street: string;
  city: string;
  postcode: string;
  country: string;
};

/** What the payment page needs to know. */
export type CheckoutOptions = {
  /** The ways to pay that work. With `test`, no money moves. */
  methods: { id: Method; test: boolean }[];
  /** Shops that can't take cash until they paid their commission on it. */
  no_cash: string[];
  countries: { code: string; name: string }[];
  /** Where the last order went. */
  address?: Address;
};

export type StartedReturn = { id: string; number: string; state: ReturnState };

/** What one shop sends for an order. */
export type SentParcel = {
  id: string;
  number: number;
  shop: Shop;
  currency: string;
  total: number;
  delivery: number;
  /** It is paid in cash when it comes. */
  cash: boolean;
  paid: boolean;
  refunded: boolean;
  cancelled: boolean;
  /** 0 ordered, 1 packed, 2 on its way, 3 at the door. */
  stage: number;
  /** When the customer said that it came. */
  arrived: string | null;
  /** The last moment to send something back. */
  back_until: string | null;
  returns: (StartedReturn & { post: number })[];
  items: {
    id: string;
    name: string;
    finish: string | null;
    image: string;
    count: number;
    price: number;
    /** How many can still go back. */
    left: number;
  }[];
};

export type Category = { handle: string; name: string };

export const sorts = {
  mix: "Random",
  shop: "Shop",
  low: "Lowest price",
  fast: "Fastest delivery",
};

export type Filter = {
  category?: string;
  shop?: string;
  max?: number;
  sort: keyof typeof sorts;
  /** Decides the random order. It changes with every visit and stays the same during one. */
  seed: string;
};

export type Found = { products: Product[]; count: number };

/** A product's page, with this shop's offer already chosen. */
export const productPath = ({ handle, finish, shop }: Product) =>
  `/products/${handle}?${new URLSearchParams({ shop: shop.handle, ...(finish && { finish }) })}`;

/** What stands on the button instead when nobody can buy it now. */
export const whyNot = ({ soldOut, shop }: Product) =>
  shop.closed ? "Closed for now" : soldOut ? "Sold out" : undefined;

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

/** What the market sells in. */
export const SIGN = "₪";
export const CURRENCY = "ils";

/** Orders from before the market moved to shekels stay in dollars. */
export const signOf = (currency: string) => (currency === "usd" ? "$" : SIGN);

/** "₪24" or "₪24.50". Sums of prices are rounded to whole agorot. */
export function money(amount: number, currency = CURRENCY) {
  const agorot = Math.round(amount * 100);
  return `${signOf(currency)}${(agorot / 100).toFixed(agorot % 100 ? 2 : 0)}`;
}

/** Browsers call Palestine "Palestinian Territories". */
export function countryName(code: string) {
  if (code.toLowerCase() === "ps") return "Palestine";
  try {
    return new Intl.DisplayNames("en", { type: "region" }).of(
      code.toUpperCase(),
    );
  } catch {
    return code;
  }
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

const words = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
];
/** "Two", for the start of a sentence. Large numbers stay numbers. */
export const inWords = (count: number) => words[count] ?? String(count);
