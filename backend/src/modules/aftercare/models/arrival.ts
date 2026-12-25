import { model } from "@medusajs/framework/utils";

/** A parcel that is at the customer's door. The customer or an admin says so. */
export const Arrival = model
  .define("arrival", {
    id: model.id({ prefix: "arr" }).primaryKey(),
    order_id: model.text(),
    /** How long things can go back. Copied, so a shop can't shorten it after a sale. */
    days: model.number(),
  })
  .indexes([{ on: ["order_id"], unique: true, where: "deleted_at IS NULL" }]);
