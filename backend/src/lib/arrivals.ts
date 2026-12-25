import type { MedusaContainer } from "@medusajs/framework/types";
import { MedusaError } from "@medusajs/framework/utils";
import { aftercareOf, daysOf } from "./aftercare";
import { type Row, findOrder, stateOf } from "./orders-office";

const DAY = 24 * 60 * 60 * 1000;

const refuse = (message: string) =>
  new MedusaError(MedusaError.Types.NOT_ALLOWED, message);

/** Writes down that a parcel is at the door. From now on the days to send something back count. */
export async function arrive(scope: MedusaContainer, order: Row) {
  await aftercareOf(scope).createArrivals({
    order_id: order.id,
    days: daysOf(order.seller?.metadata),
  });
}

/** One shop's part of an order, only for the customer who bought it. */
export async function findOwnOrder(
  scope: MedusaContainer,
  customer: string,
  id: string,
) {
  const order = await findOrder(scope, id).catch(() => undefined);
  if (!order || order.customer_id !== customer)
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Unknown order.");
  return order;
}

/** The customer says that a parcel came, or that it didn't after all. */
export async function setArrived(
  scope: MedusaContainer,
  customer: string,
  id: string,
  isHere: boolean,
) {
  const order = await findOwnOrder(scope, customer, id);
  const state = stateOf(order);
  if (isHere) {
    if (state === "delivered") return;
    if (state !== "sent")
      throw refuse("This parcel is still in the shop.");
    // Two clicks at once write it down once, because an order can arrive only once.
    await arrive(scope, order).catch(async (error) => {
      const now = await findOrder(scope, id);
      if (!now.arrival) throw error;
    });
    return;
  }
  if (!order.arrival) return;
  const [started] = await aftercareOf(scope).listParcelReturns({ order_id: id });
  if (started) throw refuse("You already send something of it back.");
  if (order.cash?.taken) throw refuse("The shop already has your money for it.");
  await aftercareOf(scope).deleteArrivals({ order_id: id });
}

/** The last moment to send something back, once the parcel is there. */
export function backUntil(order: Row) {
  if (!order.arrival) return;
  return new Date(order.arrival.at.getTime() + order.arrival.days * DAY);
}
