import { model } from "@medusajs/framework/utils";

/** Everything a customer and a shop wrote to each other. */
export const Talk = model
  .define("talk", {
    id: model.id({ prefix: "talk" }).primaryKey(),
    seller_id: model.text(),
    customer_id: model.text(),
    /** The newest note, for the lists. */
    last_at: model.dateTime(),
    last_from: model.enum(["customer", "shop"]),
    last_text: model.text(),
    /** When each side last looked. */
    customer_saw: model.dateTime().nullable(),
    shop_saw: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["seller_id", "customer_id"], unique: true, where: "deleted_at IS NULL" },
    { on: ["customer_id"] },
  ]);
