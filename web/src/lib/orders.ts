export const stages = ["waiting", "packed", "sent"] as const;
/** How far a shop is with a parcel. */
export type Stage = (typeof stages)[number];

/** An order as the shop that packs it sees it. */
export type ShopOrder = {
  id: string;
  number: number;
  stage: Stage;
  /** What the shop promised its customers. */
  send_by: string;
  arrives_by: string;
  currency: string;
  total: number;
  /** The customer pays the courier at the door. */
  cash: boolean;
  /** The customer says that it is there. */
  here: boolean;
  address: { name: string; street: string; city: string; country: string };
  items: {
    id: string;
    name: string;
    finish: string | null;
    image: string;
    count: number;
  }[];
};

/** Cash at the door is still to come once the parcel has left. */
export const waitsForCash = ({ cash, stage }: ShopOrder) =>
  cash && stage === "sent";

export const contentsOf = ({ items }: ShopOrder) =>
  items
    .map(
      ({ count, name, finish }) =>
        `${count} × ${finish ? `${name}, ${finish.toLowerCase()}` : name}`,
    )
    .join(" and ");

const DAY = 24 * 60 * 60 * 1000;

/** The number of a day on the calendar, here or in UTC. */
const dayOf = (at: Date, here: boolean) =>
  Math.floor(
    (at.getTime() - (here ? at.getTimezoneOffset() * 60_000 : 0)) / DAY,
  );

/** When the parcel has to leave, or when it arrives once it has left. */
export function promiseOf(
  { stage, send_by, arrives_by, here: isThere }: ShopOrder,
  here: boolean,
) {
  if (isThere) return "The customer has it";
  const isSent = stage === "sent";
  const day = new Date(isSent ? arrives_by : send_by);
  const left = dayOf(day, here) - dayOf(new Date(), here);
  if (left < 0) {
    if (isSent) return "Should be there by now";
    return left === -1
      ? "Should have left yesterday"
      : `Should have left ${-left} days ago`;
  }
  const verb = isSent ? "Arrives" : "Send by";
  if (left === 0) return `${verb} ${isSent ? "today" : "tonight"}`;
  if (left === 1) return `${verb} tomorrow`;
  const name = new Intl.DateTimeFormat("en", {
    ...(left < 7
      ? { weekday: "long" }
      : { day: "numeric" as const, month: "short" as const }),
    timeZone: here ? undefined : "UTC",
  }).format(day);
  return `${verb} ${name}`;
}

export function headlineOf(orders: ShopOrder[]) {
  if (!orders.length) return "No orders yet";
  const left = orders.filter((o) => o.stage === "waiting").length;
  if (!left) return "Everything is packed";
  return `${left} ${left === 1 ? "order" : "orders"} to pack`;
}
