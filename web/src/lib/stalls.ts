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

/** The six awnings a vendor can pick. `open` has sample goods on the counter. */
export const awnings = [
  {
    id: "audio",
    label: "Petrol",
    dot: "#1c7078",
    empty: audioEmpty,
    open: audioOpen,
  },
  {
    id: "kiln",
    label: "Blue",
    dot: "#3568d8",
    empty: kilnEmpty,
    open: kilnOpen,
  },
  {
    id: "desk",
    label: "Yellow",
    dot: "#f0aa12",
    empty: deskEmpty,
    open: deskOpen,
  },
  { id: "sap", label: "Green", dot: "#3f9150", empty: sapEmpty, open: sapOpen },
  {
    id: "toys",
    label: "Red",
    dot: "#e0432f",
    empty: toysEmpty,
    open: toysOpen,
  },
  {
    id: "paper",
    label: "Pink",
    dot: "#ee79a8",
    empty: paperEmpty,
    open: paperOpen,
  },
] as const;

export type AwningId = (typeof awnings)[number]["id"];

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
