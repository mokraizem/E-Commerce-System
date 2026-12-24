import type { CSSProperties } from "react";
import audioEmpty from "@/assets/stalls/audio-empty.webp";
import audioOpen from "@/assets/stalls/audio-open.webp";
import deskEmpty from "@/assets/stalls/desk-empty.webp";
import deskOpen from "@/assets/stalls/desk-open.webp";
import kilnEmpty from "@/assets/stalls/kiln-empty.webp";
import kilnOpen from "@/assets/stalls/kiln-open.webp";
import paperEmpty from "@/assets/stalls/paper-empty.webp";
import paperOpen from "@/assets/stalls/paper-open.webp";
import sapEmpty from "@/assets/stalls/sap-empty.webp";
import sapOpen from "@/assets/stalls/sap-open.webp";
import toysEmpty from "@/assets/stalls/toys-empty.webp";
import toysOpen from "@/assets/stalls/toys-open.webp";
import type { Product } from "./market";

/** The six awnings a vendor can pick, each with the colours the shop gets everywhere else. `open` has sample goods on the counter. */
export const awnings = [
  {
    id: "audio",
    label: "Petrol",
    dot: "#1c7078",
    color: "#0a454b",
    onColor: "#ffffff",
    tint: "#d8e8e9",
    empty: audioEmpty,
    open: audioOpen,
  },
  {
    id: "kiln",
    label: "Blue",
    dot: "#3568d8",
    color: "#1f46a3",
    onColor: "#ffffff",
    tint: "#dbe4f8",
    empty: kilnEmpty,
    open: kilnOpen,
  },
  {
    id: "desk",
    label: "Yellow",
    dot: "#f0aa12",
    color: "#ffce1f",
    onColor: "#16140a",
    tint: "#fff0b5",
    empty: deskEmpty,
    open: deskOpen,
  },
  {
    id: "sap",
    label: "Green",
    dot: "#3f9150",
    color: "#1f5a32",
    onColor: "#ffffff",
    tint: "#dbecdf",
    empty: sapEmpty,
    open: sapOpen,
  },
  {
    id: "toys",
    label: "Red",
    dot: "#e0432f",
    color: "#c23321",
    onColor: "#ffffff",
    tint: "#fbdfda",
    empty: toysEmpty,
    open: toysOpen,
  },
  {
    id: "paper",
    label: "Pink",
    dot: "#ee79a8",
    color: "#f79fc3",
    onColor: "#2b0d19",
    tint: "#fde1ec",
    empty: paperEmpty,
    open: paperOpen,
  },
] as const;

export type Look = {
  /** The shop's own colour, and text that is readable on it. */
  color: string;
  onColor: string;
  /** A pale version, used behind the shop's products. */
  tint: string;
  dot: string;
};

export type AwningId = (typeof awnings)[number]["id"];

export function lookOf(id?: string): Look {
  const { color, onColor, tint, dot } =
    awnings.find((a) => a.id === id) ?? awnings[0];
  return { color, onColor, tint, dot };
}

/** A shop's colours for the classes `bg-(--tint)`, `bg-(--shop)` and `text-(--on-shop)`. */
export const paintOf = ({ color, onColor, tint }: Look) =>
  ({
    "--tint": `light-dark(${tint}, color-mix(in srgb, ${color} 34%, var(--color-paper)))`,
    "--shop": color,
    "--on-shop": onColor,
  }) as CSSProperties;

export const awningIds = awnings.map((a) => a.id) as [AwningId, ...AwningId[]];

export const categories = [
  "Sound",
  "Kitchen",
  "Desk",
  "Plants",
  "Toys",
  "Paper",
  "Something else",
] as const;

/** The longest name that fits on the sign. */
export const SIGN_LENGTH = 18;

/** A stall's measurements in the units of the 3D model, seen from the front. The still pictures show exactly this part. */
export const STALL = {
  width: 155,
  height: 209,
  /** The lower edge of the picture. The ground is at 0. */
  bottom: -5.3,
  counter: 74.6,
};

/** Goods are drawn larger than the stall, or a mug would be a dot. */
const UNITS_PER_CM = 1.75;
/** How large a photo stands next to things with a true size, in centimetres. */
export const PRINT_CM = 17;
const PRINT = PRINT_CM * UNITS_PER_CM;
const SPACE = { width: 100, height: 84, gap: 5 };

/** Puts a shop's first products on its counter. Photos stand there as prints. */
export function layOut(products: Product[]) {
  const row = products
    .filter((p) => p.image)
    .slice(0, 3)
    .map((product) => ({
      product,
      width: product.size ? product.size.width * UNITS_PER_CM : PRINT,
      height: product.size ? product.size.height * UNITS_PER_CM : PRINT,
    }));
  const gaps = SPACE.gap * (row.length - 1);
  const total = row.reduce((sum, item) => sum + item.width, 0);
  const tallest = Math.max(1, ...row.map((item) => item.height));
  // One scale for all of them keeps their sizes true to each other.
  const scale = Math.min(
    1,
    (SPACE.width - gaps) / total,
    SPACE.height / tallest,
  );
  let left = -(total * scale + gaps) / 2;
  return row.map(({ product, width, height }) => {
    const x = left + (width * scale) / 2;
    left += width * scale + SPACE.gap;
    return { product, x, width: width * scale, height: height * scale };
  });
}
