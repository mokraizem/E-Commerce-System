import { model } from "@medusajs/framework/utils";

/** What a shop uses behind its counter. The details of a shop are public, and these are not. */
export const ShopDesk = model
  .define("shop_desk", {
    id: model.id({ prefix: "desk" }).primaryKey(),
    seller_id: model.text(),
    /** Where returns go. Only people who send something back read it. */
    address: model.text().default(""),
    /** Answers that the shop gives often. */
    answers: model.array().default([]),
  })
  .indexes([{ on: ["seller_id"], unique: true, where: "deleted_at IS NULL" }]);
