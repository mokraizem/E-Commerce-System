import { model } from "@medusajs/framework/utils";

/** One line of what a shop owes the market: the shop got the cash of an order, or gave some of it back. */
export const CashEntry = model
  .define("cash_entry", {
    id: model.id({ prefix: "cash" }).primaryKey(),
    seller_id: model.text(),
    order_id: model.text(),
    /** The order's number and customer, as the shop reads them. */
    number: model.number(),
    who: model.text(),
    kind: model.enum(["sale", "back"]),
    /** What changed hands, and how much of that was for the goods. */
    cash: model.bigNumber(),
    goods: model.bigNumber(),
    /** The commission on it. Below zero when money went back. */
    amount: model.bigNumber(),
    /** Why money went back. */
    note: model.text().default(""),
    /** The payment to the market that covers it. */
    payment_id: model.text().nullable(),
  })
  .indexes([
    {
      on: ["order_id"],
      unique: true,
      where: "kind = 'sale' AND deleted_at IS NULL",
    },
    { on: ["seller_id"] },
    { on: ["payment_id"] },
  ]);
