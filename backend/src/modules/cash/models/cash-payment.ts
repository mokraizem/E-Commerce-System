import { model } from "@medusajs/framework/utils";

/** Commission that a shop sent to the market. An admin says when it arrived. */
export const CashPayment = model
  .define("cash_payment", {
    id: model.id({ prefix: "cpay" }).primaryKey(),
    seller_id: model.text(),
    amount: model.bigNumber(),
    arrived_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["seller_id"] },
    // A shop waits for one payment at a time.
    {
      name: "IDX_cash_payment_one_waits",
      on: ["seller_id"],
      unique: true,
      where: "arrived_at IS NULL AND deleted_at IS NULL",
    },
  ]);
