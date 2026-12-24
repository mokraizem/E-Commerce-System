import { model } from "@medusajs/framework/utils";

/** One line in the log of what admins did. Names are copied, so a line stays readable after its subject is gone. */
export const AdminAction = model
  .define("admin_action", {
    id: model.id({ prefix: "act" }).primaryKey(),
    /** The admin's email. */
    admin: model.text(),
    /** For example "sellers.suspend". */
    action: model.text(),
    subject_id: model.text().nullable(),
    subject: model.text(),
    /** The reason, the new amount, or the names of the changed fields. */
    detail: model.text(),
  })
  .indexes([{ on: ["subject_id"] }, { on: ["created_at"] }]);
