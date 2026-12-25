import { model } from "@medusajs/framework/utils";

/** One box that goes back to a shop. */
export const ParcelReturn = model
  .define("parcel_return", {
    id: model.id({ prefix: "ret" }).primaryKey(),
    /** "118-1" is the first box that goes back from order 118. The customer writes it on the box. */
    number: model.text(),
    order_id: model.text(),
    seller_id: model.text(),
    customer_id: model.text(),
    /** `asked` waits for the market, `refused` is where the market agreed with the shop. */
    state: model.enum(["packed", "sent", "here", "asked", "done", "refused"]),
    /** What is in it, with the names and prices of the order. */
    items: model.json(),
    /** What the things cost, and the courier when the shop pays for it. */
    goods: model.bigNumber(),
    post: model.bigNumber(),
    sent_at: model.dateTime().nullable(),
    here_at: model.dateTime().nullable(),
    closed_at: model.dateTime().nullable(),
    /** What the shop or the customer told the market, and who asked. */
    claim: model.text().nullable(),
    claimed_by: model.enum(["shop", "customer"]).nullable(),
    /** What an admin wants to know from the shop. */
    question: model.text().nullable(),
    /** Why the market decided what it decided. */
    verdict: model.text().nullable(),
  })
  .indexes([
    { on: ["number"], unique: true, where: "deleted_at IS NULL" },
    { on: ["order_id"] },
    { on: ["seller_id"] },
    { on: ["state"] },
  ]);
