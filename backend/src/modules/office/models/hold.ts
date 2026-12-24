import { model } from "@medusajs/framework/utils";

/** Something an admin has stopped: a customer who can't sign in, or a product nobody can put back on sale. */
export const Hold = model
  .define("office_hold", {
    id: model.id({ prefix: "hold" }).primaryKey(),
    kind: model.enum(["customer", "product"]),
    subject_id: model.text(),
    reason: model.text(),
  })
  .indexes([{ on: ["subject_id"], unique: true, where: "deleted_at IS NULL" }]);
