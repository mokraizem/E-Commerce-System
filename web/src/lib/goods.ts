import type { Product, Shop } from "./market";
import type { VendorShop } from "./session";
import { lookOf } from "./stalls";

export const PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];
export const MOST_PHOTOS = 8;
/** For photos and 3D files. Vercel refuses requests over 4.5 MB. */
export const LARGEST_FILE = 4 * 1024 * 1024;
export const NAME_LENGTH = 60;
export const CAPTION_LENGTH = 90;

export type Delivery = {
  /** Shekels for one parcel. */
  fee: number;
  /** Days. */
  packs: number;
  arrives: number;
};

/** What a form about a product says. */
export type GoodsInput = {
  name: string;
  /** One line under the name, or nothing. */
  caption: string;
  about: string;
  price: number;
  stock: number;
  /** The id of a category. */
  category: string;
  /** Full addresses, as the upload gave them. The first one is shown first. */
  photos: string[];
  /** The address of a 3D file, for things that have one. */
  model: string | null;
  /** Centimetres. */
  width: number | null;
  height: number | null;
  /** The first photo has no background, so it can stand on the shelf at its true size. */
  cutout: boolean;
  hidden: boolean;
};

/** Something in the vendor's own shop, hidden things too. */
export type Goods = Omit<GoodsInput, "category"> & {
  id: string;
  handle: string;
  finish: string | null;
  category: string | null;
  thumbnail: string | null;
  /** Another shop wrote it, so only the price and the stock are this vendor's. */
  borrowed: boolean;
};

/** Reads "12,50" as well as "12.50". Anything that is no number gives nothing. */
export function toNumber(text: string) {
  const plain = text.trim().replace(",", ".");
  return /^\d+(\.\d*)?$|^\.\d+$/.test(plain) ? Number(plain) : undefined;
}

export const stateOf = ({ hidden, stock }: Goods) =>
  hidden ? "Hidden" : stock > 0 ? "On sale" : "Sold out";

export const nameOf = ({ name, finish }: Goods) =>
  finish ? `${name}, ${finish.toLowerCase()}` : name;

/** Our own site hands out the photos, so the address inside the site is enough to show one. */
export const photoPath = (url: string) =>
  URL.canParse(url) ? new URL(url).pathname : url;

/** The shop as the street shows it. */
export const toStreet = ({
  id,
  handle,
  name,
  awning,
  sells,
  closed,
}: VendorShop): Shop => ({
  ...lookOf(awning),
  id,
  handle,
  name,
  awning,
  sells,
  closed,
  pays: [],
});

/** What was just saved, as it stands on the counter. */
export const toProduct = (goods: Goods, shop: Shop): Product => ({
  id: goods.id,
  handle: goods.handle,
  name: goods.name,
  caption: goods.caption || undefined,
  soldOut: !goods.stock,
  price: goods.price,
  image: goods.photos[0] ? photoPath(goods.photos[0]) : "",
  size:
    goods.cutout && goods.width && goods.height
      ? { width: goods.width, height: goods.height }
      : undefined,
  shop,
});
