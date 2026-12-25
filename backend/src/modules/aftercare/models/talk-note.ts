import { model } from "@medusajs/framework/utils";

/** One message. */
export const TalkNote = model
  .define("talk_note", {
    id: model.id({ prefix: "note" }).primaryKey(),
    talk_id: model.text(),
    from: model.enum(["customer", "shop"]),
    text: model.text(),
    /** The product it is about, with its name and photo as they were. */
    thing: model.json().nullable(),
  })
  .indexes([{ on: ["talk_id", "created_at"] }]);
