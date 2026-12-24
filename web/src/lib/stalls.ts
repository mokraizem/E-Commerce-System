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
